const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authorizeRoles } = require('../middleware/authRbac');
const { listUsers, updateUserRole } = require('../services/auth0Management');

const router = express.Router();
const prisma = new PrismaClient();

router.get('/', authorizeRoles('System Admin'), async (req, res) => {
  try {
    const result = await listUsers({ page: req.query.page, perPage: req.query.per_page });
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Admin user listing failed:', error.message);
    res.status(error.status || 502).json({
      success: false,
      error: error.status ? error.message : 'Could not load users from Auth0. Check the Management API configuration.'
    });
  }
});

router.put('/:userId/role', authorizeRoles('System Admin'), async (req, res) => {
  const userId = String(req.params.userId || '');
  const role = req.body?.role;
  if (!userId || (!role && role !== null)) {
    return res.status(400).json({ success: false, error: 'A user and role are required.' });
  }

  try {
    const result = await updateUserRole(req, userId, role);
    if (result.changed) {
      await prisma.auditLog.create({
        data: {
          user_id: req.auth?.payload?.sub || 'unknown',
          action: role === 'Pending Approval' ? 'REMOVE_USER_ROLE' : 'ASSIGN_USER_ROLE',
          record_reference: `${result.user.email || result.user.user_id} (${role || 'Pending Approval'})`
        }
      }).catch(error => console.error('Could not write user-role audit record:', error.message));
    }
    res.json({
      success: true,
      message: result.changed ? 'User role updated.' : 'The user already has that role.',
      data: { user_id: result.user.user_id, email: result.user.email, roles: result.roles }
    });
  } catch (error) {
    console.error('Admin role update failed:', error.message);
    res.status(error.status || 502).json({
      success: false,
      error: error.status ? error.message : 'Could not update the user role in Auth0.'
    });
  }
});

module.exports = router;
