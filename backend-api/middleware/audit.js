const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const auditLogMiddleware = (actionName) => {
  return async (req, res, next) => {
    // Capture original json response method to log after success
    const originalJson = res.json.bind(res);
    res.json = async function (data) {
      try {
        const userId = req.auth?.payload?.sub || req.body?.responsible_officer || 'System_Officer';
        const recordRef = req.params.id || data?.data?.id || 'GLOBAL_OPERATION';

        await prisma.auditLog.create({
          data: {
            user_id: userId,
            action: actionName,
            record_reference: String(recordRef)
          }
        });
      } catch (err) {
        console.error('Audit logging failed:', err);
      }
      return originalJson(data);
    };
    next();
  };
};

module.exports = auditLogMiddleware;