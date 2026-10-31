const { auth } = require('express-oauth2-jwt-bearer');
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const reportsRouter = require('./reports');
require('dotenv').config();

const app = express();
const prisma = new PrismaClient();

const checkJwt = auth({
  audience: process.env.AUTH0_AUDIENCE || 'http://localhost:3000',
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL || 'https://dev-pontlaifk12m6bqz.us.auth0.com'
});

// Global Middleware
app.use(express.json());
app.use(cors());


// Import Sub-Routers
const registerRoutes = require('./register');
const feedbackRoutes = require('./feedback');
const institutionsRoutes = require('./institutions'); 
const locationsRoutes = require('./locations');

// Mount Protected API Routes
app.use('/api/beneficiaries', checkJwt, registerRoutes);
app.use('/api/ml', checkJwt, feedbackRoutes);
app.use('/api/reports', checkJwt, reportsRouter);
app.use('/api/institutions', checkJwt, institutionsRoutes);
app.use('/api/locations', checkJwt, locationsRoutes);

// Dashboard Summary Metrics Endpoint
// GET /api/dashboard/metrics in backend-api/index.js
app.get('/api/dashboard/metrics', checkJwt, async (req, res) => {
  try {
    const totalBeneficiaries = await prisma.beneficiary.count();

    // Count real pending flags in PostgreSQL
    const pendingFlags = await prisma.duplicateFlag.count({
      where: { status: 'Pending' }
    });

    res.json({
      totalBeneficiaries,
      pendingFlags,
      activeInstitutions: 6,
      institutionsAddedThisMonth: 2
    });
  } catch (error) {
    console.error("Dashboard metrics error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Audit Stream Log Endpoint
app.get('/api/reports/audit-stream', checkJwt, async (req, res) => {
  try {
    res.json([
      { id: 1, timestamp: new Date().toISOString(), user: 'Admin_Eunice', action: 'Merged Record BEN-1092 with BEN-5081' },
      { id: 2, timestamp: new Date(Date.now() - 3600000).toISOString(), user: 'Admin_Eunice', action: 'Completed automated batch similarity scan' },
      { id: 3, timestamp: new Date(Date.now() - 86400000).toISOString(), user: 'Admin_Super', action: 'Administrator login session initialized' }
    ]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`SBMS Backend running on port ${PORT}`);
});

