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

router.get('/', checkJwt, authorizeRoles('System Admin', 'Institution Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { status, type } = req.query;

    let whereClause = {};
    if (status && status !== 'ALL') whereClause.status = status;
    if (type && type !== 'ALL') whereClause.assistance_type = type;

    const records = await prisma.assistanceRecord.findMany({
      where: whereClause,
      include: {
        beneficiary: {
          select: {
            registration_number: true,
            full_name: true,
            category: true,
            institution: { select: { name: true } }
          }
        }
      },
      orderBy: { date_provided: 'desc' }
    });

    const formatted = records.map(r => ({
      id: r.id,
      beneficiary_reg_no: r.beneficiary?.registration_number || 'N/A',
      beneficiary_name: r.beneficiary?.full_name || 'Unknown',
      institution_name: r.beneficiary?.institution?.name || 'N/A',
      assistance_type: r.assistance_type,
      description: r.description || '',
      responsible_officer: r.responsible_officer,
      status: r.status,
      date_provided: r.date_provided
    }));

    res.json({ success: true, data: formatted });
  } catch (error) {
    console.error('Error fetching assistance records:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/', checkJwt, authorizeRoles('System Admin', 'Institution Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { registration_number, assistance_type, description, responsible_officer, status } = req.body;

    if (!registration_number || !assistance_type || !responsible_officer) {
      return res.status(400).json({ success: false, error: 'Missing required assistance fields.' });
    }

    const beneficiary = await prisma.beneficiary.findFirst({
      where: {
        OR: [
          { registration_number: registration_number },
          { id: registration_number }
        ]
      }
    });

    if (!beneficiary) {
      return res.status(404).json({ success: false, error: `Beneficiary '${registration_number}' not found.` });
    }

    const newAssistance = await prisma.assistanceRecord.create({
      data: {
        beneficiary_id: beneficiary.id,
        assistance_type,
        description,
        responsible_officer,
        status: status || 'Pending'
      }
    });

    await prisma.auditLog.create({
      data: {
        user_id: responsible_officer || 'System_Admin',
        action: 'CREATE_ASSISTANCE',
        record_reference: beneficiary.id
      }
    });

    res.status(201).json({ success: true, data: newAssistance });
  } catch (error) {
    console.error('Error recording assistance:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.put('/:id/status', checkJwt, authorizeRoles('System Admin', 'Institution Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const updated = await prisma.assistanceRecord.update({
      where: { id },
      data: { status }
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Error updating assistance status:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/assistance/beneficiary/:id - Record support directly via beneficiary UUID
router.post('/beneficiary/:id', async (req, res) => {
  try {
    const beneficiary_id = req.params.id;
    const { assistance_type, description, responsible_officer, status } = req.body;

    const newAssistance = await prisma.assistanceRecord.create({
      data: {
        beneficiary_id,
        assistance_type,
        description,
        responsible_officer,
        status: status || 'Pending'
      }
    });

    await prisma.auditLog.create({
      data: {
        user_id: responsible_officer || 'System_Admin',
        action: 'CREATE_ASSISTANCE',
        record_reference: beneficiary_id
      }
    });

    res.status(201).json({ success: true, data: newAssistance });
  } catch (error) {
    console.error('Error recording assistance:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/assistance/beneficiary/:id - Get historical support logs for a beneficiary
router.get('/beneficiary/:id', async (req, res) => {
  try {
    const beneficiary_id = req.params.id;
    const records = await prisma.assistanceRecord.findMany({
      where: { beneficiary_id },
      orderBy: { date_provided: 'desc' }
    });
    res.json({ success: true, data: records });
  } catch (error) {
    console.error('Error fetching assistance records:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;