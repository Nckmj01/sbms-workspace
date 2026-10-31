const express = require('express');
const router = express.Router();

// GET /api/reports/model-metrics
router.get('/model-metrics', async (req, res) => {
  try {
    const mlResponse = await fetch('http://127.0.0.1:8000/metrics');
    if (mlResponse.ok) {
      const metrics = await mlResponse.json();
      return res.json(metrics);
    }
    
    res.status(500).json({ error: "Failed to fetch metrics from FastAPI." });
  } catch (error) {
    console.error("Error fetching model metrics:", error.message);
    res.status(500).json({ error: "ML microservice unreachable at port 8000." });
  }
});

// GET /api/reports/audit-stream
router.get('/audit-stream', async (req, res) => {
  res.json([
    { id: 1, timestamp: new Date().toISOString(), user: "System Officer", action: "Batch Duplicate Scan Executed" }
  ]);
});

module.exports = router;