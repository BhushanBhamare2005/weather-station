const fs = require('node:fs/promises');
const path = require('node:path');

function filePath() {
  return process.env.REPORTS_FILE || path.join(__dirname, '..', 'data', 'reports.json');
}

async function readAll() {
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
  const reports = await readAll();
  const report = { id: require('node:crypto').randomUUID(), ...data, createdAt: new Date().toISOString() };
  reports.push(report);
  await writeAll(reports);
  return report;
}

async function update(id, data) {
  const reports = await readAll();
  const index = reports.findIndex((report) => report.id === id);
  if (index < 0) return null;
  reports[index] = { ...reports[index], ...data, updatedAt: new Date().toISOString() };
  await writeAll(reports);
  return reports[index];
}

async function remove(id) {
  const reports = await readAll();
  const remaining = reports.filter((report) => report.id !== id);
  if (remaining.length === reports.length) return false;
  await writeAll(remaining);
  return true;
}

module.exports = { list, find, create, update, remove };