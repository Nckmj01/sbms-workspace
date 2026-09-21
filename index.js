const express = require('express');
const { Pool } = require('pg');
require('dotenv').config();
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_DATABASE,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

const requiredTextFields = [
    'registration_number',
    'national_identification_number',
    'full_name',
    'date_of_birth',
];

function validateBeneficiary(body) {
    const errors = [];

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { errors: ['Request body must be a JSON object.'] };
    }

    const institutionId = Number(body.institution_id);
    if (!Number.isInteger(institutionId) || institutionId <= 0) {
        errors.push('institution_id must be a positive integer.');
    }

    requiredTextFields.forEach((field) => {
        if (typeof body[field] !== 'string' || !body[field].trim()) {
            errors.push(`${field} is required.`);
        }
    });

    if (typeof body.date_of_birth === 'string' && body.date_of_birth.trim()) {
        const dateOfBirth = body.date_of_birth.trim();
        const parsedDate = new Date(`${dateOfBirth}T00:00:00Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== dateOfBirth) {
            errors.push('date_of_birth must be a valid date in YYYY-MM-DD format.');
        }
    }

    ['gender', 'contact_information'].forEach((field) => {
        if (body[field] !== undefined && body[field] !== null && typeof body[field] !== 'string') {
            errors.push(`${field} must be text when provided.`);
        }
    });

    if (errors.length) {
        return { errors };
    }

    return {
        values: [
            institutionId,
            body.registration_number.trim(),
            body.national_identification_number.trim(),
            body.full_name.trim(),
            body.date_of_birth.trim(),
            body.gender?.trim() || null,
            body.contact_information?.trim() || null,
        ],
    };
}

function parseBeneficiaryId(value) {
    const beneficiaryId = Number(value);
    return Number.isInteger(beneficiaryId) && beneficiaryId > 0 ? beneficiaryId : null;
}

function sendDatabaseError(err, res) {
    console.error(err.message);

    if (err.code === '23503') {
        return res.status(400).json({ error: 'institution_id must reference an existing institution.' });
    }

    return res.status(500).json({ error: 'Server Error' });
}

// Beneficiary Registration Endpoint
app.post('/api/beneficiaries', async (req, res) => {
    const { errors, values } = validateBeneficiary(req.body);
    if (errors) {
        return res.status(400).json({ errors });
    }

    try {
        const result = await pool.query(
            `INSERT INTO Beneficiaries (institution_id, registration_number, national_identification_number, full_name, date_of_birth, gender, contact_information) 
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            values
        );
        return res.status(201).json(result.rows[0]);
    } catch (err) {
        return sendDatabaseError(err, res);
    }
});

// Retrieve Beneficiary Profiles
app.get('/api/beneficiaries', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM Beneficiaries');
        res.status(200).json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// Retrieve one beneficiary profile
app.get('/api/beneficiaries/:id', async (req, res) => {
    const beneficiaryId = parseBeneficiaryId(req.params.id);
    if (!beneficiaryId) {
        return res.status(400).json({ error: 'Beneficiary ID must be a positive integer.' });
    }

    try {
        const result = await pool.query('SELECT * FROM Beneficiaries WHERE beneficiary_id = $1', [beneficiaryId]);
        if (!result.rowCount) {
            return res.status(404).json({ error: 'Beneficiary not found.' });
        }
        return res.status(200).json(result.rows[0]);
    } catch (err) {
        return sendDatabaseError(err, res);
    }
});

// Update a beneficiary profile
app.put('/api/beneficiaries/:id', async (req, res) => {
    const beneficiaryId = parseBeneficiaryId(req.params.id);
    if (!beneficiaryId) {
        return res.status(400).json({ error: 'Beneficiary ID must be a positive integer.' });
    }

    const { errors, values } = validateBeneficiary(req.body);
    if (errors) {
        return res.status(400).json({ errors });
    }

    try {
        const result = await pool.query(
            `UPDATE Beneficiaries
             SET institution_id = $1, registration_number = $2, national_identification_number = $3,
                 full_name = $4, date_of_birth = $5, gender = $6, contact_information = $7
             WHERE beneficiary_id = $8
             RETURNING *`,
            [...values, beneficiaryId]
        );
        if (!result.rowCount) {
            return res.status(404).json({ error: 'Beneficiary not found.' });
        }
        return res.status(200).json(result.rows[0]);
    } catch (err) {
        return sendDatabaseError(err, res);
    }
});

// Delete a beneficiary profile
app.delete('/api/beneficiaries/:id', async (req, res) => {
    const beneficiaryId = parseBeneficiaryId(req.params.id);
    if (!beneficiaryId) {
        return res.status(400).json({ error: 'Beneficiary ID must be a positive integer.' });
    }

    try {
        const result = await pool.query('DELETE FROM Beneficiaries WHERE beneficiary_id = $1 RETURNING beneficiary_id', [beneficiaryId]);
        if (!result.rowCount) {
            return res.status(404).json({ error: 'Beneficiary not found.' });
        }
        return res.status(204).send();
    } catch (err) {
        return sendDatabaseError(err, res);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`SBMS Backend running on port ${PORT}`);
});
