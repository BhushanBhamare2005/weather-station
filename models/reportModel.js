const fs = require('node:fs/promises');
const path = require('node:path');

const useBlobStorage = () => process.env.VERCEL === '1';

function filePath() {
  return process.env.REPORTS_FILE || path.join(__dirname, '..', 'data', 'reports.json');
}

function blobPath(id) {
  return `reports/${id}.json`;
}

async function readBlobReport(pathname) {
  const { get } = require('@vercel/blob');
  const result = await get(pathname, { access: 'private', useCache: false });
  if (!result) return null;
  if (result.statusCode !== 200 || !result.stream) throw new Error('Unable to read report from Blob storage.');
  return JSON.parse(await new Response(result.stream).text());
}

async function readBlobReports() {
  const { list } = require('@vercel/blob');
  const reports = [];
  let cursor;
  let hasMore;

  do {
    const page = await list({ prefix: 'reports/', limit: 1000, cursor });
    for (const blob of page.blobs) {
      const report = await readBlobReport(blob.pathname);
      if (report) reports.push(report);
    }
    cursor = page.cursor;
    hasMore = page.hasMore;
  } while (hasMore && cursor);

  return reports;
}

async function writeBlobReport(report, overwrite = false) {
  const { put } = require('@vercel/blob');
  await put(blobPath(report.id), JSON.stringify(report, null, 2), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: overwrite,
    contentType: 'application/json'
  });
}

async function readAll() {
  if (useBlobStorage()) return readBlobReports();

  try {
    const content = await fs.readFile(filePath(), 'utf8');
    const reports = JSON.parse(content);
    if (!Array.isArray(reports)) throw new Error('Report storage must contain a JSON array.');
    return reports;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeAll(reports) {
  const destination = filePath();
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const temporary = `${destination}.${process.pid}.tmp`;
  await fs.writeFile(temporary, `${JSON.stringify(reports, null, 2)}\n`, 'utf8');
  await fs.rename(temporary, destination);
}

async function list(filters = {}) {
  let reports = await readAll();
  if (filters.city) reports = reports.filter((report) => report.city.toLowerCase().includes(filters.city.toLowerCase()));
  if (filters.from) reports = reports.filter((report) => report.observationDate >= filters.from);
  if (filters.to) reports = reports.filter((report) => report.observationDate <= filters.to);
  return reports.sort((a, b) => b.observationDate.localeCompare(a.observationDate));
}

async function find(id) {
  return (await readAll()).find((report) => report.id === id) || null;
}

async function create(data) {
  const report = { id: require('node:crypto').randomUUID(), ...data, createdAt: new Date().toISOString() };
  if (useBlobStorage()) {
    await writeBlobReport(report);
    return report;
  }

  const reports = await readAll();
  reports.push(report);
  await writeAll(reports);
  return report;
}

async function update(id, data) {
  if (useBlobStorage()) {
    const existing = await readBlobReport(blobPath(id));
    if (!existing) return null;
    const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };
    await writeBlobReport(updated, true);
    return updated;
  }

  const reports = await readAll();
  const index = reports.findIndex((report) => report.id === id);
  if (index < 0) return null;
  reports[index] = { ...reports[index], ...data, updatedAt: new Date().toISOString() };
  await writeAll(reports);
  return reports[index];
}

async function remove(id) {
  if (useBlobStorage()) {
    const existing = await readBlobReport(blobPath(id));
    if (!existing) return false;
    const { del } = require('@vercel/blob');
    await del(blobPath(id));
    return true;
  }

  const reports = await readAll();
  const remaining = reports.filter((report) => report.id !== id);
  if (remaining.length === reports.length) return false;
  await writeAll(remaining);
  return true;
}

module.exports = { list, find, create, update, remove };