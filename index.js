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

// Beneficiary Registration Endpoint
app.post('/api/beneficiaries', async (req, res) => {
    const { institution_id, registration_number, national_identification_number, full_name, date_of_birth, gender, contact_information } = req.body;
    try {
        const result = await pool.query(
            `INSERT INTO Beneficiaries (institution_id, registration_number, national_identification_number, full_name, date_of_birth, gender, contact_information) 
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [institution_id, registration_number, national_identification_number, full_name, date_of_birth, gender, contact_information]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`SBMS Backend running on port ${PORT}`);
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