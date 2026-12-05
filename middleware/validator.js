const conditions = new Set(['Clear', 'Partly cloudy', 'Cloudy', 'Rain', 'Snow', 'Thunderstorm', 'Fog', 'Other']);

function validateReport(req, res, next) {
  const report = req.body;
  const errors = [];
  const requiredText = (key, label) => {
    if (typeof report[key] !== 'string' || !report[key].trim()) errors.push(`${label} is required.`);
  };
  const number = (key, label, min, max = Infinity) => {
    const value = Number(report[key]);
    if (report[key] === '' || report[key] === undefined || !Number.isFinite(value)) errors.push(`${label} must be a valid number.`);
    else if (value < min || value > max) errors.push(`${label} must be between ${min} and ${max === Infinity ? 'a reasonable limit' : max}.`);
  };

  requiredText('stationName', 'Station name');
  requiredText('stationId', 'Station ID');
  requiredText('city', 'City');
  if (typeof report.city === 'string' && report.city.trim() && !/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]{0,79}$/u.test(report.city.trim())) errors.push('City must be a valid city name.');
  if (typeof report.stationId === 'string' && report.stationId.length > 40) errors.push('Station ID must be 40 characters or fewer.');
  if (typeof report.stationName === 'string' && report.stationName.length > 80) errors.push('Station name must be 80 characters or fewer.');
  if (typeof report.city === 'string' && report.city.length > 80) errors.push('City must be 80 characters or fewer.');
  number('temperature', 'Temperature', -90, 65);
  number('humidity', 'Humidity', 0, 100);
  number('windSpeed', 'Wind speed', 0, 400);
  number('pressure', 'Atmospheric pressure', 1, 1200);
  number('rainfall', 'Rainfall', 0, 1000);
  if (!conditions.has(report.condition)) errors.push('Weather condition is not recognized.');
  if (typeof report.observationDate !== 'string' || !report.observationDate || Number.isNaN(Date.parse(report.observationDate))) {
    errors.push('Observation date must be a valid date.');
  }
  if (report.notes !== undefined && (typeof report.notes !== 'string' || report.notes.length > 500)) errors.push('Notes must be text with a maximum of 500 characters.');

  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });
  req.validatedReport = {
    stationName: report.stationName.trim(),
    stationId: report.stationId.trim(),
    city: report.city.trim(),
    temperature: Number(report.temperature),
    humidity: Number(report.humidity),
    windSpeed: Number(report.windSpeed),
    pressure: Number(report.pressure),
    rainfall: Number(report.rainfall),
    condition: report.condition,
    observationDate: new Date(report.observationDate).toISOString(),
    notes: (report.notes || '').trim()
  };
  next();
}

module.exports = { validateReport };