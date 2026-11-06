const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { auth } = require('express-oauth2-jwt-bearer');
const { authorizeRoles, maskSensitiveData } = require('../middleware/authRbac');

const router = express.Router();
const prisma = new PrismaClient();

const checkJwt = auth({
  audience: process.env.AUTH0_AUDIENCE || 'http://localhost:3000',
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL || 'https://dev-pontlaifk12m6bqz.us.auth0.com'
});

router.get('/eligible', checkJwt, authorizeRoles('System Admin', 'Emergency Response Officer'), maskSensitiveData, async (req, res) => {
  try {
    const { risk_level, priority_label, channel } = req.query;

    const beneficiaries = await prisma.beneficiary.findMany({
      where: {
        status: 'Active',
        communication_preference: {
          consent_status: true,
          ...(channel ? { permitted_channels: { contains: channel } } : {})
        },
        ...(risk_level ? { location: { risk_level } } : {})
      },
      include: {
        location: true,
        institution: true,
        communication_preference: true,
        priorities: { orderBy: { createdAt: 'desc' }, take: 1 }
      }
    });

    const formatted = beneficiaries.map(b => {
      const latestPriority = b.priorities?.[0]?.priority_category || 'Medium';
      return {
        id: b.id,
        registration_number: b.registration_number,
        full_name: b.full_name,
        national_id: b.national_identification_number || 'N/A',
        channel: b.communication_preference?.permitted_channels || 'SMS',
        risk_level: b.location?.risk_level || 'Low',
        ward: b.location?.ward || 'N/A',
        institution: b.institution?.name || 'N/A',
        priority_label: latestPriority
      };
    });

    const filtered = priority_label && priority_label !== 'ALL'
      ? formatted.filter(b => b.priority_label === priority_label)
      : formatted;

    res.json({ success: true, count: filtered.length, data: filtered });
  } catch (error) {
    console.error("Notification eligibility error:", error);
    res.status(500).json({ error: "Failed to fetch notification contact list." });
  }
});

router.get('/export/csv', checkJwt, authorizeRoles('System Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { priority_label } = req.query;

    const beneficiaries = await prisma.beneficiary.findMany({
      where: {
        status: 'Active',
        communication_preference: { consent_status: true }
      },
      include: {
        location: true,
        communication_preference: true,
        priorities: { orderBy: { createdAt: 'desc' }, take: 1 }
      }
    });

    let records = beneficiaries.map(b => ({
      reg_no: b.registration_number,
      name: b.full_name,
      national_id: b.national_identification_number || '',
      channel: b.communication_preference?.permitted_channels || 'SMS',
      risk: b.location?.risk_level || 'Low',
      priority: b.priorities?.[0]?.priority_category || 'Medium'
    }));

    if (priority_label && priority_label !== 'ALL') {
      records = records.filter(r => r.priority === priority_label);
    }

    const csvHeader = 'registration_number,full_name,national_id,permitted_channel,risk_level,priority_category\n';
    const csvRows = records.map(r => `"${r.reg_no}","${r.name}","${r.national_id}","${r.channel}","${r.risk}","${r.priority}"`).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="sms_notification_eligible_list.csv"');
    res.status(200).send(csvHeader + csvRows);
  } catch (error) {
    console.error("Export CSV error:", error);
    res.status(500).json({ error: "Failed to export notification CSV." });
  }
});

module.exports = router;