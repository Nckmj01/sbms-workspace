const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const auditLogMiddleware = require('../middleware/audit');

// POST /api/institutions - Register an institution
router.post('/', auditLogMiddleware('CREATE_INSTITUTION'), async (req, res) => {
  try {
    const { name, code, type, location_id, contact_email, contact_phone } = req.body;
    
    const newInstitution = await prisma.institution.create({
      data: {
        name,
        code,
        type,
        location_id: location_id ? parseInt(location_id) : null,
        contact_email,
        contact_phone
      },
      include: { location: true }
    });

    res.status(201).json({ success: true, data: newInstitution });
  } catch (error) {
    console.error('Error creating institution:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/institutions - Retrieve all institutions with counts
router.get('/', async (req, res) => {
  try {
    const institutions = await prisma.institution.findMany({
      include: {
        location: true,
        _count: {
          select: { beneficiaries: true }
        }
      }
    });

    res.json({ success: true, data: institutions });
  } catch (error) {
    console.error('Error fetching institutions:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;