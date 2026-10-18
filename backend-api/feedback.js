const express = require('express');
const { PrismaClient } = require('@prisma/client');

const router = express.Router();
const prisma = new PrismaClient();

// POST /api/ml/feedback
router.post('/feedback', async (req, res) => {
  try {
    const { record_1, record_2, name_jaro_winkler, national_id_levenshtein, human_label } = req.body;

    if (human_label === undefined || !record_1 || !record_2) {
      return res.status(400).json({ error: "Missing required feedback data." });
    }

    const feedback = await prisma.activeLearningFeedback.create({
      data: {
        record_1,
        record_2,
        name_jaro_winkler: parseFloat(name_jaro_winkler),
        national_id_levenshtein: parseFloat(national_id_levenshtein),
        human_label: parseInt(human_label)
      }
    });

    res.status(201).json({ message: "Feedback saved.", data: feedback });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error." });
  }
});

module.exports = router;