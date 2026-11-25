const APP_ROLE_NAMES = [
  'System Admin',
  'Registration Officer',
  'Institution Admin',
  'Emergency Response Officer',
  'Beneficiary',
  'Pending Approval'
];

let cachedToken = null;

function getAuth0Domain() {
  const configured = process.env.AUTH0_DOMAIN || process.env.AUTH0_ISSUER_BASE_URL;
  if (!configured) throw new Error('Auth0 Management API is not configured.');
  return configured.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

function getManagementConfig() {
  const domain = getAuth0Domain();
  const clientId = process.env.AUTH0_MGMT_CLIENT_ID;
  const clientSecret = process.env.AUTH0_MGMT_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error('Auth0 Management API is not configured.');
  return {
    domain,
    clientId,
    clientSecret,
    audience: process.env.AUTH0_MGMT_AUDIENCE || `https://${domain}/api/v2/`
  };
}

async function getManagementToken() {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 60000) return cachedToken.value;

  const config = getManagementConfig();
  const response = await fetch(`https://${config.domain}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      audience: config.audience,
      grant_type: 'client_credentials'
    })
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.access_token) {
    const error = new Error('Could not connect to the Auth0 Management API. Check the server credentials and API permissions.');
    error.status = response.status || 502;
    throw error;
  }

  cachedToken = {
    value: body.access_token,
    expiresAt: now + Number(body.expires_in || 3600) * 1000
  };
  return cachedToken.value;
}

async function managementRequest(path, options = {}) {
  const config = getManagementConfig();
  const token = await getManagementToken();
  const response = await fetch(`https://${config.domain}/api/v2/${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(body?.message || 'Auth0 could not complete the user-management request.');
    error.status = response.status;
    throw error;
  }
  return body;
}

async function listAllRoleMembers(roleId) {
  const pageSize = 100;
  const members = [];
  let page = 0;
  let total = null;

  do {
    const query = new URLSearchParams({ page: String(page), per_page: String(pageSize), include_totals: 'true' });
    const result = await managementRequest(`roles/${encodeURIComponent(roleId)}/users?${query}`);
    const pageMembers = Array.isArray(result) ? result : (result?.users || []);
    members.push(...pageMembers);
    total = Number.isFinite(result?.total) ? result.total : null;
    page += 1;
  } while (total !== null && members.length < total && page < 100);

  return members;
}

async function getApplicationRoles() {
  const result = await managementRequest('roles?include_totals=true&per_page=100&page=0');
  const roles = Array.isArray(result) ? result : (result?.roles || []);
  return roles.filter(role => APP_ROLE_NAMES.includes(role.name));
}

async function listUsers({ page = 0, perPage = 50 } = {}) {
  const safePage = Math.max(0, Number.parseInt(page, 10) || 0);
  const safePerPage = Math.min(100, Math.max(1, Number.parseInt(perPage, 10) || 50));
  const query = new URLSearchParams({
    page: String(safePage),
    per_page: String(safePerPage),
    include_totals: 'true',
    sort: 'created_at:-1',
    fields: 'user_id,name,email,picture,created_at,last_login,logins_count,email_verified,blocked',
    include_fields: 'true'
  });

  const [userResult, roles] = await Promise.all([
    managementRequest(`users?${query}`),
    getApplicationRoles()
  ]);
  const users = Array.isArray(userResult) ? userResult : (userResult?.users || []);

  const roleMemberships = await Promise.all(roles.map(async role => ({
    role,
    users: await listAllRoleMembers(role.id)
  })));

  const rolesByUser = new Map();
  for (const membership of roleMemberships) {
    for (const member of membership.users) {
      if (!rolesByUser.has(member.user_id)) rolesByUser.set(member.user_id, []);
      rolesByUser.get(member.user_id).push(membership.role.name);
    }
  }

  return {
    users: users.map(user => ({
      user_id: user.user_id,
      name: user.name || user.nickname || user.email || 'Unnamed account',
      email: user.email || '',
      picture: user.picture || '',
      created_at: user.created_at || null,
      last_login: user.last_login || null,
      logins_count: user.logins_count || 0,
      email_verified: user.email_verified === true,
      blocked: user.blocked === true,
      roles: rolesByUser.get(user.user_id) || []
    })),
    roles: APP_ROLE_NAMES.filter(name => name !== 'Pending Approval' && roles.some(role => role.name === name)),
    total: Number(userResult?.total || users.length),
    page: safePage,
    per_page: safePerPage
  };
}

async function assignApplicationRole(userId, roleName, actorSubject) {
  if (roleName !== null && !APP_ROLE_NAMES.includes(roleName)) {
    const error = new Error('Select a valid TriageFlow role.');
    error.status = 400;
    throw error;
  }

  const safeUserId = encodeURIComponent(userId);
  const [targetUser, roles, currentRoles] = await Promise.all([
    managementRequest(`users/${safeUserId}?fields=user_id,name,email&include_fields=true`),
    getApplicationRoles(),
    managementRequest(`users/${safeUserId}/roles?per_page=100&page=0`)
  ]);
  const appRolesById = new Map(roles.map(role => [role.id, role]));
  const assignedAppRoles = (Array.isArray(currentRoles) ? currentRoles : [])
    .filter(role => appRolesById.has(role.id));
  const currentNames = assignedAppRoles.map(role => appRolesById.get(role.id).name);

  const nextRole = roleName === 'Pending Approval' ? null : roleName;
  const nextRoleObject = nextRole ? roles.find(role => role.name === nextRole) : null;
  if (nextRole && !nextRoleObject) {
    const error = new Error(`The ${nextRole} role is not configured in Auth0.`);
    error.status = 409;
    throw error;
  }

  const sameRole = nextRole
    ? currentNames.length === 1 && currentNames[0] === nextRole
    : currentNames.length === 0;
  if (sameRole) return { user: targetUser, roles: currentNames, changed: false };

  if (targetUser.user_id === actorSubject) {
    const error = new Error('You cannot change your own role.');
    error.status = 403;
    throw error;
  }

  if (currentNames.includes('System Admin') && nextRole !== 'System Admin') {
    const adminRole = roles.find(role => role.name === 'System Admin');
    const administrators = adminRole ? await listAllRoleMembers(adminRole.id) : [];
    if (administrators.length <= 1) {
      const error = new Error('The last System Admin cannot be removed.');
      error.status = 409;
      throw error;
    }
  }

  const existingRoleIds = assignedAppRoles.map(role => role.id);
  const nextRoleId = nextRoleObject?.id;
  const rolesToRemove = existingRoleIds.filter(id => id !== nextRoleId);
  let newlyAddedRole = false;

  try {
    if (nextRoleId && !existingRoleIds.includes(nextRoleId)) {
      await managementRequest(`users/${safeUserId}/roles`, {
        method: 'POST',
        body: JSON.stringify({ roles: [nextRoleId] })
      });
      newlyAddedRole = true;
    }

    if (rolesToRemove.length) {
      await managementRequest(`users/${safeUserId}/roles`, {
        method: 'DELETE',
        body: JSON.stringify({ roles: rolesToRemove })
      });
    }
  } catch (error) {
    if (newlyAddedRole) {
      try {
        await managementRequest(`users/${safeUserId}/roles`, {
          method: 'DELETE',
          body: JSON.stringify({ roles: [nextRoleId] })
        });
      } catch (rollbackError) {
        console.error('Could not roll back a partially completed Auth0 role update:', rollbackError.message);
      }
    }
    throw error;
  }

  return { user: targetUser, roles: nextRole ? [nextRole] : [], changed: true };
}

async function updateUserRole(req, userId, roleName) {
  return assignApplicationRole(userId, roleName, req.auth?.payload?.sub || '');
}

module.exports = { APP_ROLE_NAMES, listUsers, updateUserRole };
