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

// Mount Protected API Routes
app.use('/api/beneficiaries', checkJwt, registerRoutes);
app.use('/api/ml', checkJwt, feedbackRoutes);
app.use('/api/reports', checkJwt, reportsRouter);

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

// Model Evaluation Metrics Endpoint
// app.get('/api/reports/model-metrics', checkJwt, async (req, res) => {
//   try {
//     res.json({
//       accuracy: 89.2,
//       precision: 91.5,
//       recall: 86.4,
//       f1Score: 88.8
//     });
//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// });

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

// POST /api/auth/terminate-all-sessions
app.post('/api/auth/terminate-all-sessions', checkJwt, async (req, res) => {
  try {
    const userId = req.auth?.payload?.sub;

    if (!userId) {
      return res.status(400).json({ error: 'User identifier (sub) missing from token.' });
    }

    console.log(`[AUTH] Initiating session termination for user: ${userId}`);

    // 1. Fetch Management API Access Token
    const tokenRes = await fetch(`https://${process.env.AUTH0_DOMAIN}/oauth/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.AUTH0_MANAGEMENT_CLIENT_ID,
        client_secret: process.env.AUTH0_MANAGEMENT_CLIENT_SECRET,
        audience: `https://${process.env.AUTH0_DOMAIN}/api/v2/`,
        grant_type: 'client_credentials'
      })
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok) {
      console.error('[AUTH ERROR] Management Token Failed:', tokenData);
      return res.status(500).json({ error: 'Management API authentication failed.' });
    }

    // 2. Revoke all active sessions for the user across Auth0
    const revokeRes = await fetch(
      `https://${process.env.AUTH0_DOMAIN}/api/v2/users/${encodeURIComponent(userId)}/sessions`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`
        }
      }
    );

    if (revokeRes.status === 204 || revokeRes.ok) {
      console.log(`[AUTH SUCCESS] All remote sessions deleted for ${userId}`);
      return res.json({ success: true, message: 'All active sessions terminated successfully.' });
    } else {
      const revokeError = await revokeRes.json();
      console.error('[AUTH ERROR] Revoke Sessions Failed:', revokeError);
      return res.status(500).json({ error: revokeError.message || 'Failed to revoke remote sessions.' });
    }
  } catch (error) {
    console.error('[AUTH ERROR] Exception:', error.message);
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`SBMS Backend running on port ${PORT}`);
});

