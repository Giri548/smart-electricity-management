const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { getPool } = require('../database/pool');

async function authenticate(req, res, next) {
  if (!env.jwtSecret) {
    return res.status(500).json({
      error: { code: 'SERVER_CONFIGURATION', message: 'Authentication is not configured' }
    });
  }

  const authorization = req.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'A valid bearer token is required' }
    });
  }

  let claims;
  try {
    claims = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    return res.status(401).json({
      error: { code: 'INVALID_TOKEN', message: 'The session has expired or the token is invalid' }
    });
  }

  if (!claims || typeof claims !== 'object' || typeof claims.sub !== 'string' || !claims.sub) {
    return res.status(401).json({
      error: { code: 'INVALID_TOKEN', message: 'The session has expired or the token is invalid' }
    });
  }

  try {
    const [users] = await getPool().execute(
      'SELECT role, is_active FROM users WHERE id = ? LIMIT 1',
      [claims.sub]
    );
    const account = users[0];
    if (!account || !account.is_active) {
      return res.status(401).json({
        error: { code: 'INVALID_TOKEN', message: 'The session is expired, invalid, or no longer active' }
      });
    }

    req.user = { ...claims, role: account.role };
    return next();
  } catch (error) {
    return next(error);
  }
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'You do not have permission to perform this action' }
      });
    }
    return next();
  };
}

module.exports = { authenticate, authorizeRoles };
