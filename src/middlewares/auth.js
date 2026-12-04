const jwt = require('jsonwebtoken');

/**
 * Middleware de autenticação JWT.
 * Exige cabeçalho Authorization no formato "Bearer <token>".
 */
function auth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || typeof authHeader !== 'string') {
    return res.status(401).json({
      erro: 'Token não informado'
    });
  }

  const partes = authHeader.trim().split(/\s+/);
  if (partes.length !== 2 || !/^Bearer$/i.test(partes[0]) || !partes[1]) {
    return res.status(401).json({
      erro: 'Token não informado'
    });
  }

  const token = partes[1];
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    console.error('Variável de ambiente JWT_SECRET não configurada.');
    return res.status(500).json({
      erro: 'Erro de configuração de autenticação no servidor.'
    });
  }

  try {
    const decoded = jwt.verify(token, secret);
    req.usuario = decoded;
    return next();
  } catch (error) {
    return res.status(401).json({
      erro: 'Token inválido ou expirado'
    });
  }
}

module.exports = auth;
