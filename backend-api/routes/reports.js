const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { auth } = require('express-oauth2-jwt-bearer');
const { authorizeRoles } = require('../middleware/authRbac');

const prisma = new PrismaClient();

const checkJwt = auth({
  audience: process.env.AUTH0_AUDIENCE || 'http://localhost:3000',
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL || 'https://dev-pontlaifk12m6bqz.us.auth0.com'
});

const { ML_METRICS_URL } = require('../config/serviceUrls');
const ML_METRICS_TIMEOUT_MS = Number.parseInt(process.env.ML_METRICS_TIMEOUT_MS || '30000', 10);

router.get('/analytics', checkJwt, authorizeRoles('System Admin', 'Institution Admin'), async (req, res) => {
  try {
    const totalBeneficiaries = await prisma.beneficiary.count();
    const activeBeneficiaries = await prisma.beneficiary.count({ where: { status: 'Active' } });
    const totalAssistanceRecords = await prisma.assistanceRecord.count();
    const totalDuplicateFlags = await prisma.duplicateFlag.count();
    const pendingDuplicateFlags = await prisma.duplicateFlag.count({ where: { status: 'Pending' } });

    const institutionStats = await prisma.institution.findMany({
      select: {
        name: true,
        _count: { select: { beneficiaries: true } }
      }
    });

    const assistanceStats = await prisma.assistanceRecord.groupBy({
      by: ['assistance_type'],
      _count: { id: true }
    });

    let mlMetrics = null;
    try {
      const mlRes = await fetch(ML_METRICS_URL, {
        signal: AbortSignal.timeout(Number.isFinite(ML_METRICS_TIMEOUT_MS) ? ML_METRICS_TIMEOUT_MS : 30000)
      });
      if (!mlRes.ok) throw new Error(`ML metrics endpoint returned ${mlRes.status}`);
      mlMetrics = await mlRes.json();
    } catch (mlErr) {
      console.warn("Could not load saved ML evaluation metrics:", mlErr.message);
    }

    res.json({
      success: true,
      summary: {
        totalBeneficiaries,
        activeBeneficiaries,
        totalAssistanceRecords,
        totalDuplicateFlags,
        pendingDuplicateFlags
      },
      institutionDistribution: institutionStats.map(i => ({
        name: i.name,
        count: i._count.beneficiaries
      })),
      assistanceStats: assistanceStats.map(a => ({
        type: a.assistance_type,
        count: a._count.id
      })),
      mlMetrics
    });
  } catch (error) {
    console.error("Error generating analytics report:", error);
    res.status(500).json({ success: false, error: "Failed to compile aggregate platform metrics." });
  }
});

router.get('/audit-stream', checkJwt, authorizeRoles('System Admin'), async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({
      take: 20,
      orderBy: { timestamp: 'desc' }
    });
    res.json({ success: true, data: logs });
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    res.status(500).json({ success: false, error: "Failed to fetch audit log stream." });
  }
});

module.exports = router;
