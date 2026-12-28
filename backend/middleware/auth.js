const jwt = require('jsonwebtoken');
const env = require('../config/env');

function authenticate(req, res, next) {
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

  try {
    req.user = jwt.verify(token, env.jwtSecret);
    return next();
  } catch (error) {
    return res.status(401).json({
      error: { code: 'INVALID_TOKEN', message: 'The session has expired or the token is invalid' }
    });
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
