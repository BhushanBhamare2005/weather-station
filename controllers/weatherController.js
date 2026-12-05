const weatherService = require('../services/weatherService');
const reportModel = require('../models/reportModel');

async function current(req, res, next) {
  try {
    const result = await weatherService.getWeather(req.query.city || 'London');
    if (result.notFound) return res.status(404).json({ error: `No city found for "${req.query.city}".` });
    res.json(result);
  } catch (error) { next(error); }
}

async function forecast(req, res, next) {
  try {
    const result = await weatherService.getWeather(req.query.city || 'London');
    if (result.notFound) return res.status(404).json({ error: `No city found for "${req.query.city}".` });
    res.json({ source: result.source, location: result.location, daily: result.daily, notice: result.notice });
  } catch (error) { next(error); }
}

async function history(req, res, next) {
  try {
    const reports = await reportModel.list({ city: req.query.city, from: req.query.from, to: req.query.to });
    res.json({ count: reports.length, records: reports });
  } catch (error) { next(error); }
}

module.exports = { current, forecast, history };