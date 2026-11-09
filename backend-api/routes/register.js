const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const jaroWinkler = require('jaro-winkler');
const levenshtein = require('fast-levenshtein');
const { auth } = require('express-oauth2-jwt-bearer');
const auditLogMiddleware = require('../middleware/audit');
const { authorizeRoles, maskSensitiveData } = require('../middleware/authRbac');

const prisma = new PrismaClient();

const checkJwt = auth({
  audience: process.env.AUTH0_AUDIENCE || 'http://localhost:3000',
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL || 'https://dev-pontlaifk12m6bqz.us.auth0.com'
});

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000/predict';

function getNormalizedLevenshtein(str1, str2) {
  if (!str1 || !str2) return 1.0;
  const distance = levenshtein.get(String(str1).toLowerCase(), String(str2).toLowerCase());
  const maxLength = Math.max(String(str1).length, String(str2).length);
  return distance / maxLength;
}

const handleRegistration = async (req, res) => {
  try {
    let {
      registration_number,
      full_name,
      national_identification_number,
      date_of_birth,
      institution_id,
      location_id
    } = req.body;

    if (!full_name || !national_identification_number) {
      return res.status(400).json({ error: "Missing required registration attributes." });
    }

    // Auto-generate Registration Number if not passed from frontend
    if (!registration_number) {
      const year = new Date().getFullYear();
      const randomSeq = Math.floor(1000 + Math.random() * 9000);
      registration_number = `STR-${year}-${randomSeq}`;
    }

    // Ensure national ID is stored clean (digits only)
    const cleanNationalID = String(national_identification_number).replace(/\D/g, '');

    // Resolve location_id from selected institution if not explicitly passed
    let finalLocationId = location_id ? parseInt(location_id, 10) : null;
    if (!finalLocationId && institution_id) {
      const inst = await prisma.institution.findUnique({
        where: { id: parseInt(institution_id, 10) }
      });
      finalLocationId = inst?.location_id || null;
    }

    const existingStudents = await prisma.beneficiary.findMany();

    for (const student of existingStudents) {
      const name_jaro = jaroWinkler(full_name.toLowerCase(), student.full_name.toLowerCase());
      const id_levenshtein = getNormalizedLevenshtein(
        cleanNationalID,
        student.national_identification_number
      );

      if (name_jaro < 0.50) continue;

      try {
        const mlResponse = await fetch(ML_SERVICE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name_jaro_winkler: name_jaro,
            national_id_levenshtein: id_levenshtein
          })
        });

        if (mlResponse.ok) {
          const mlData = await mlResponse.json();

          if (mlData.is_duplicate) {
            if (mlData.human_label_required) {
              const generatedFlagId = `FLG-${Date.now().toString().slice(-6)}`;

              await prisma.duplicateFlag.create({
                data: {
                  flagId: generatedFlagId,
                  existingRecordId: String(student.id),
                  existingRecordName: student.full_name,
                  existingDob: student.date_of_birth ? new Date(student.date_of_birth).toISOString().split('T')[0] : 'N/A',
                  existingRegNo: student.registration_number,
                  newRecordId: `TEMP-${Date.now().toString().slice(-4)}`,
                  newRecordName: full_name,
                  newDob: date_of_birth ? new Date(date_of_birth).toISOString().split('T')[0] : 'N/A',
                  newRegNo: registration_number,
                  score: parseFloat((mlData.confidence * 100).toFixed(1)),
                  status: 'Pending',
                  mismatchField: name_jaro < id_levenshtein ? 'Name variation' : 'National ID mismatch'
                }
              });

              return res.status(202).json({
                status: "flagged",
                message: "Registration paused. Flagged for officer review.",
                confidence: mlData.confidence,
                flagId: generatedFlagId,
                matched_student: student.full_name,
                potential_match: student.registration_number
              });
            } else {
              return res.status(409).json({
                status: "rejected",
                message: "Exact duplicate found. Registration denied.",
                confidence: mlData.confidence,
                matched_student: student.full_name,
                potential_match: student.registration_number
              });
            }
          }
        }
      } catch (mlErr) {
        console.warn("ML Service unavailable, proceeding with database validation:", mlErr.message);
      }
    }

    const newStudent = await prisma.beneficiary.create({
      data: {
        registration_number,
        full_name,
        national_identification_number: cleanNationalID,
        date_of_birth: date_of_birth ? new Date(date_of_birth) : null,
        institution_id: parseInt(institution_id, 10) || 101,
        location_id: finalLocationId
      }
    });

    res.status(201).json({
      status: "success",
      message: "Student registered successfully.",
      data: newStudent
    });

  } catch (error) {
    console.error("Registration Error:", error);
    res.status(500).json({ error: "Internal server error during registration." });
  }
};

router.post('/', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), handleRegistration);
router.post('/register', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), handleRegistration);

// NEW: Institution Onboarding Route (With Address & Coordinates Support)
router.post('/institution', checkJwt, authorizeRoles('System Admin', 'Registration Officer', 'Institution Admin'), async (req, res) => {
  try {
    let { name, code, type, contact_email, address, latitude, longitude, location_id } = req.body;

    if (!name) {
      return res.status(400).json({ error: "Institution name is required." });
    }

    // Auto-generate code if missing
    if (!code) {
      const words = name.trim().split(/\s+/);
      const initials = words.map(w => w[0].toUpperCase()).join('').slice(0, 3);
      const randomNum = Math.floor(100 + Math.random() * 900);
      code = `${initials}-${randomNum}`;
    }

    const newInstitution = await prisma.institution.create({
      data: {
        name,
        code,
        type: type || 'University',
        contact_email: contact_email || null,
        address: address || null,
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        location_id: location_id ? parseInt(location_id, 10) : null
      }
    });

    res.status(201).json({
      success: true,
      message: "Institution onboarded successfully.",
      data: newInstitution
    });
  } catch (error) {
    console.error('Institution onboarding error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/directory', checkJwt, authorizeRoles('System Admin', 'Registration Officer', 'Institution Admin'), maskSensitiveData, async (req, res) => {
  try {
    const { search, institution_id, status } = req.query;
    const where = {};

    if (search) {
      where.OR = [
        { full_name: { contains: search, mode: 'insensitive' } },
        { registration_number: { contains: search, mode: 'insensitive' } },
        { national_identification_number: { contains: search, mode: 'insensitive' } }
      ];
    }
    if (institution_id) where.institution_id = parseInt(institution_id, 10);
    if (status) where.status = status;

    const beneficiaries = await prisma.beneficiary.findMany({
      where,
      include: {
        institution: { include: { location: true } },
        location: true
      },
      orderBy: { id: 'desc' }
    });

    res.json({ success: true, data: beneficiaries });
  } catch (error) {
    console.error('Directory fetch error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/affected', checkJwt, authorizeRoles('System Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { risk_level, county, sub_county, ward } = req.query;

    const locationFilter = {};
    if (risk_level) locationFilter.risk_level = risk_level;
    if (county) locationFilter.county = county;
    if (sub_county) locationFilter.sub_county = sub_county;
    if (ward) locationFilter.ward = ward;

    const affectedBeneficiaries = await prisma.beneficiary.findMany({
      where: {
        OR: [
          { location: { is: locationFilter } },
          { institution: { location: { is: locationFilter } } }
        ]
      },
      include: {
        location: true,
        institution: { include: { location: true } }
      }
    });

    res.json({
      success: true,
      count: affectedBeneficiaries.length,
      data: affectedBeneficiaries
    });
  } catch (error) {
    console.error('Error fetching affected beneficiaries:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.get('/:id', checkJwt, maskSensitiveData, async (req, res) => {
  try {
    const { id } = req.params;
    const beneficiary = await prisma.beneficiary.findUnique({
      where: { id: parseInt(id, 10) || id },
      include: {
        institution: { include: { location: true } },
        location: true
      }
    });

    if (!beneficiary) {
      return res.status(404).json({ success: false, error: "Beneficiary not found." });
    }

    res.json({ success: true, data: beneficiary });
  } catch (error) {
    console.error('Fetch profile error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.put('/:id', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), auditLogMiddleware('UPDATE_BENEFICIARY'), async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body;

    const updateData = {};
    if (body.full_name !== undefined) updateData.full_name = body.full_name;
    if (body.registration_number !== undefined) updateData.registration_number = body.registration_number;
    if (body.national_identification_number !== undefined) updateData.national_identification_number = body.national_identification_number;
    if (body.date_of_birth !== undefined) updateData.date_of_birth = body.date_of_birth ? new Date(body.date_of_birth) : null;
    if (body.category !== undefined) updateData.category = body.category;
    if (body.status !== undefined) updateData.status = body.status;
    if (body.institution_id !== undefined) updateData.institution_id = parseInt(body.institution_id, 10);
    if (body.location_id !== undefined) updateData.location_id = body.location_id ? parseInt(body.location_id, 10) : null;

    const updated = await prisma.beneficiary.update({
      where: { id: parseInt(id, 10) || id },
      data: updateData,
      include: {
        institution: { include: { location: true } },
        location: true
      }
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Update beneficiary error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.delete('/:id', checkJwt, authorizeRoles('System Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.beneficiary.delete({
      where: { id: parseInt(id, 10) || id }
    });
    res.json({ success: true, message: `Beneficiary ${id} deleted permanently.` });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete beneficiary." });
  }
});

module.exports = router;