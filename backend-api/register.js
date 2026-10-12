const express = require('express');
const { PrismaClient } = require('@prisma/client');
const jaroWinkler = require('jaro-winkler');
const levenshtein = require('fast-levenshtein');

const router = express.Router();
const prisma = new PrismaClient();

// FastAPI Microservice URL
const ML_SERVICE_URL = 'http://127.0.0.1:8000/predict';

// Helper to convert raw Levenshtein distance to a 0.0 - 1.0 scale
function getNormalizedLevenshtein(str1, str2) {
  if (!str1 || !str2) return 1.0;
  const distance = levenshtein.get(str1.toLowerCase(), str2.toLowerCase());
  const maxLength = Math.max(str1.length, str2.length);
  return distance / maxLength; 
}

router.post('/register', async (req, res) => {
  try {
    const { 
      registration_number, 
      full_name, 
      national_identification_number, 
      date_of_birth, 
      institution_id 
    } = req.body;

    // 1. Fetch existing beneficiaries
    // In production, you would filter this by institution_id to limit the search space
    const existingStudents = await prisma.beneficiary.findMany();

    // 2. Compare the new student against existing records
    for (const student of existingStudents) {
      const name_jaro = jaroWinkler(full_name.toLowerCase(), student.full_name.toLowerCase());
      const id_levenshtein = getNormalizedLevenshtein(
        national_identification_number, 
        student.national_identification_number
      );

      // Skip obvious non-matches to save Python API calls (e.g., names less than 50% similar)
      if (name_jaro < 0.50) continue;

      // 3. Send scores to Python ML Service
      const mlResponse = await fetch(ML_SERVICE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name_jaro_winkler: name_jaro,
          national_id_levenshtein: id_levenshtein
        })
      });

      const mlData = await mlResponse.json();

      // 4. Handle the ML Prediction
      if (mlData.is_duplicate) {
        if (mlData.human_label_required) {
          // Model thinks it's a duplicate, but confidence is below 85%
          return res.status(202).json({
            status: "flagged",
            message: "Registration paused. Flagged for Beneficiary Officer manual review.",
            confidence: mlData.confidence,
            potential_match: student.registration_number
          });
        } else {
          // Model is highly confident it is a duplicate
          return res.status(409).json({
            status: "rejected",
            message: "Exact duplicate found. Registration denied.",
            confidence: mlData.confidence,
            matched_student: student.registration_number
          });
        }
      }
    }

    // 5. If loop completes with no duplicates, insert into PostgreSQL
    const newStudent = await prisma.beneficiary.create({
      data: {
        registration_number,
        full_name,
        national_identification_number,
        date_of_birth: new Date(date_of_birth),
        institution_id: parseInt(institution_id)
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
});

module.exports = router;