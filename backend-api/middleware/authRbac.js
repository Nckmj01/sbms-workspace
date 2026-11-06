const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    // Read roles from Auth0 custom claim or fallback development header
    const userRoles = req.auth?.payload?.['https://sbms.org/roles'] || 
                      (req.headers['x-user-role'] ? [req.headers['x-user-role']] : ['System Admin']);

    const isAuthorized = allowedRoles.some(role => userRoles.includes(role));

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: Access requires one of the following roles: ${allowedRoles.join(', ')}`
      });
    }

    req.userRoles = userRoles;
    next();
  };
};

// Privacy sanitizer: Masks National ID for non-emergency officers
const maskSensitiveData = (req, res, next) => {
  const userRoles = req.auth?.payload?.['https://sbms.org/roles'] || 
                    (req.headers['x-user-role'] ? [req.headers['x-user-role']] : []);

  const canViewSensitive = userRoles.includes('System Admin') || userRoles.includes('Emergency Response Officer');

  if (!canViewSensitive) {
    const originalJson = res.json;
    res.json = function (body) {
      if (body && body.data) {
        if (Array.isArray(body.data)) {
          body.data = body.data.map(sanitizeRecord);
        } else {
          body.data = sanitizeRecord(body.data);
        }
      }
      return originalJson.call(this, body);
    };
  }
  next();
};

function sanitizeRecord(item) {
  if (!item) return item;
  const sanitized = { ...item };
  if (sanitized.national_identification_number) {
    sanitized.national_identification_number = '••••-••••-' + String(sanitized.national_identification_number).slice(-4);
  }
  if (sanitized.national_id) {
    sanitized.national_id = '••••-••••-' + String(sanitized.national_id).slice(-4);
  }
  return sanitized;
}

module.exports = { authorizeRoles, maskSensitiveData };