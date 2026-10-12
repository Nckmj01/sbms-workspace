const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// Mount Prisma Routes
const registerRoutes = require('./register');
const feedbackRoutes = require('./feedback'); 

// The Inference Pipeline (Sprint 3)
app.use('/api/beneficiaries', registerRoutes);

// The Active Learning Pipeline (Sprint 3)
app.use('/api/ml', feedbackRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`SBMS Backend running on port ${PORT}`);
});