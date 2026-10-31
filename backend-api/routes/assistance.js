const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// POST /api/beneficiaries/:id/assistance - Record support for a beneficiary
router.post('/:id/assistance', async (req, res) => {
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

    // Automatically record an audit log for this action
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

// GET /api/beneficiaries/:id/assistance - Get historical support logs for a beneficiary
router.get('/:id/assistance', async (req, res) => {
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