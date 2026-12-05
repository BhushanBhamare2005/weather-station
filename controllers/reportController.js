const reportModel = require('../models/reportModel');

async function list(req, res, next) {
  try {
    const reports = await reportModel.list({ city: req.query.city, from: req.query.from, to: req.query.to });
    res.json({ count: reports.length, reports });
  } catch (error) { next(error); }
}

async function get(req, res, next) {
  try {
    const report = await reportModel.find(req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    res.json(report);
  } catch (error) { next(error); }
}

async function create(req, res, next) {
  try {
    const report = await reportModel.create(req.validatedReport);
    res.status(201).json(report);
  } catch (error) { next(error); }
}

async function update(req, res, next) {
  try {
    const report = await reportModel.update(req.params.id, req.validatedReport);
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    res.json(report);
  } catch (error) { next(error); }
}

async function remove(req, res, next) {
  try {
    const removed = await reportModel.remove(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Report not found.' });
    res.status(204).send();
  } catch (error) { next(error); }
}

module.exports = { list, get, create, update, remove };