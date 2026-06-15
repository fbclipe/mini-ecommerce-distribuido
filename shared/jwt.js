const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'minha-chave-jwt-dev';

function signToken(payload, expiresIn = '24h') {
  return jwt.sign(payload, SECRET, { expiresIn });
}

function authMiddleware(requiredRole = null) {
  return (req, res, next) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token ausente' });
    }

    try {
      const decoded = jwt.verify(header.slice(7), SECRET);
      req.user = decoded;

      if (requiredRole && decoded.role !== requiredRole) {
        return res.status(403).json({ error: 'Sem permissao' });
      }

      next();
    } catch {
      return res.status(401).json({ error: 'Token invalido ou expirado' });
    }
  };
}

module.exports = { signToken, authMiddleware };
