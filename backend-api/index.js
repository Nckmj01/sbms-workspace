require('dotenv').config();

const { auth } = require('express-oauth2-jwt-bearer');
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const reportsRouter = require('./routes/reports');

const app = express();
const prisma = new PrismaClient();

const checkJwt = auth({
  audience: process.env.AUTH0_AUDIENCE || 'http://localhost:3000',
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL || 'https://dev-pontlaifk12m6bqz.us.auth0.com'
});

// Global Middleware
app.use(express.json());
const frontendOrigins = (process.env.FRONTEND_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);
app.use(cors({ origin: frontendOrigins }));

app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'healthy' });
  } catch (error) {
    console.error('Backend health check failed:', error.message);
    res.status(503).json({ status: 'unavailable' });
  }
});

// Import Sub-Routers
const registerRoutes = require('./routes/register');
const feedbackRoutes = require('./routes/feedback');
const institutionsRoutes = require('./routes/institutions'); 
const locationsRoutes = require('./routes/locations');
const assistanceRoutes = require('./routes/assistance');
const notificationsRoutes = require('./routes/notifications');
const triageRoutes = require('./routes/triage');
const adminUsersRoutes = require('./routes/adminUsers');

// Mount Protected API Routes
app.use('/api/beneficiaries', checkJwt, registerRoutes);
app.use('/api/ml', checkJwt, feedbackRoutes);
app.use('/api/reports', checkJwt, reportsRouter);
app.use('/api/institutions', checkJwt, institutionsRoutes);
app.use('/api/locations', checkJwt, locationsRoutes);
app.use('/api/beneficiaries', checkJwt, assistanceRoutes);
app.use('/api/assistance', checkJwt, assistanceRoutes);
app.use('/api/notifications', checkJwt, notificationsRoutes);
app.use('/api/triage', checkJwt, triageRoutes);
app.use('/api/beneficiaries/triage', checkJwt, triageRoutes);
app.use('/api/admin/users', checkJwt, adminUsersRoutes);


// Dashboard Summary Metrics Endpoint
// GET /api/dashboard/metrics in backend-api/index.js
app.get('/api/dashboard/metrics', checkJwt, async (req, res) => {
  try {
    const totalBeneficiaries = await prisma.beneficiary.count();

    const pendingFlags = await prisma.duplicateFlag.count({
      where: { status: 'Pending' }
    });

    const activeInstitutions = await prisma.institution.count({
      where: { status: 'Active' }
    });

    res.json({
      totalBeneficiaries,
      pendingFlags,
      activeInstitutions,
      institutionsAddedThisMonth: activeInstitutions
    });
  } catch (error) {
    console.error("Dashboard metrics error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Audit Stream Log Endpoint
app.get('/api/reports/audit-stream', checkJwt, async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { timestamp: 'desc' },
      take: 20
    });
    
    const formattedLogs = logs.map(log => ({
      id: log.id,
      timestamp: log.timestamp.toISOString(),
      user: log.user_id,
      action: `${log.action} on record reference: ${log.record_reference}`
    }));

    res.json(formattedLogs);
  } catch (error) {
    console.error("Audit stream error:", error);
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`SBMS Backend running on port ${PORT}`);
});

