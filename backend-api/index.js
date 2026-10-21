const { auth } = require('express-oauth2-jwt-bearer');

const checkJwt = auth({
  audience: 'http://localhost:3000',
  issuerBaseURL: 'https://dev-pontlaifk12m6bqz.us.auth0.com'
});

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
// checkJwt is injected here to protect all register endpoints
app.use('/api/beneficiaries', checkJwt, registerRoutes);

// The Active Learning Pipeline (Sprint 3)
// checkJwt is injected here to protect all feedback endpoints
app.use('/api/ml', checkJwt, feedbackRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`SBMS Backend running on port ${PORT}`);
});