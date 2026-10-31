const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// POST /api/locations - Register a new geographical location (County, Ward, etc.)
router.post('/', async (req, res) => {
  try {
    const { county, sub_county, ward, community, coordinates } = req.body;
    
    const newLocation = await prisma.location.create({
      data: { county, sub_county, ward, community, coordinates }
    });

    res.status(201).json({ success: true, data: newLocation });
  } catch (error) {
    console.error('Error creating location:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/locations - Retrieve all locations
router.get('/', async (req, res) => {
  try {
    const locations = await prisma.location.findMany({
      include: {
        _count: {
          select: { beneficiaries: true, institutions: true }
        }
      }
    });
    res.json({ success: true, data: locations });
  } catch (error) {
    console.error('Error fetching locations:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/locations/:id/beneficiaries - Get beneficiaries filtered by specific location ID[cite: 9]
router.get('/:id/beneficiaries', async (req, res) => {
  try {
    const locationId = parseInt(req.params.id);
    const beneficiaries = await prisma.beneficiary.findMany({
      where: { location_id: locationId },
      include: { institution: true, location: true }
    });
    res.json({ success: true, data: beneficiaries });
  } catch (error) {
    console.error('Error fetching beneficiaries by location:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;