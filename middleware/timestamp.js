module.exports = function timestamp(req, res, next) {
  req.requestTime = new Date().toISOString();
  res.setHeader('X-Request-Time', req.requestTime);
  next();
};