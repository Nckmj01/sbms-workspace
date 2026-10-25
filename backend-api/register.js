const express = require('express');
const { PrismaClient } = require('@prisma/client');
const jaroWinkler = require('jaro-winkler');
const levenshtein = require('fast-levenshtein');
const router = express.Router();
const prisma = new PrismaClient();

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000/predict';

function getNormalizedLevenshtein(str1, str2) {
  if (!str1 || !str2) return 1.0;
  const distance = levenshtein.get(String(str1).toLowerCase(), String(str2).toLowerCase());
  const maxLength = Math.max(String(str1).length, String(str2).length);
  return distance / maxLength; 
}

const handleRegistration = async (req, res) => {
  try {
    const { 
      registration_number, 
      full_name, 
      national_identification_number, 
      date_of_birth, 
      institution_id 
    } = req.body;

    if (!registration_number || !full_name || !national_identification_number) {
      return res.status(400).json({ error: "Missing required registration attributes." });
    }

    const existingStudents = await prisma.beneficiary.findMany();

    for (const student of existingStudents) {
      const name_jaro = jaroWinkler(full_name.toLowerCase(), student.full_name.toLowerCase());
      const id_levenshtein = getNormalizedLevenshtein(
        national_identification_number, 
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
        national_identification_number,
        date_of_birth: date_of_birth ? new Date(date_of_birth) : null,
        institution_id: parseInt(institution_id, 10) || 101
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

router.post('/', handleRegistration);
router.post('/register', handleRegistration);

router.get('/', async (req, res) => {
  try {
    const beneficiaries = await prisma.beneficiary.findMany({
      orderBy: { id: 'desc' }
    });
    res.json(beneficiaries);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch beneficiaries." });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.beneficiary.delete({
      where: { id: parseInt(id) || id }
    });
    res.json({ success: true, message: `Beneficiary ${id} deleted permanently.` });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete beneficiary." });
  }
});

module.exports = router;