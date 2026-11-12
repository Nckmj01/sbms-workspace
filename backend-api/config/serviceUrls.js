const configuredMlUrl = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';
const ML_SERVICE_URL = configuredMlUrl
  .replace(/\/+$/, '')
  .replace(/\/predict\/duplicate$/, '');

module.exports = {
  ML_SERVICE_URL,
  ML_DUPLICATE_URL: `${ML_SERVICE_URL}/predict/duplicate`,
  ML_METRICS_URL: process.env.ML_METRICS_URL || `${ML_SERVICE_URL}/metrics`
};
