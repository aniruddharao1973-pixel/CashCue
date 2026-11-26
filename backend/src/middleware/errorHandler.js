function errorHandler(err, req, res, _next) {
  console.error(`[Error] ${req.method} ${req.originalUrl}:`, err.message);
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Duplicate record already exists' });
  }
  if (err.code === '22P02') {
    return res.status(400).json({ error: 'Invalid identifier or value format' });
  }
  const status = err.status || 500;
  return res.status(status).json({
    error: status === 500 ? 'Internal server error' : err.message,
  });
}

module.exports = { errorHandler };
