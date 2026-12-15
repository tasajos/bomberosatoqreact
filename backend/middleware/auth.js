import jwt from 'jsonwebtoken';

export function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Token requerido' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(403).json({ error: 'Token inválido o expirado' });
  }
}

// Roles válidos de la institución. Un usuario tiene un rol principal (users.role)
// y, opcionalmente, un segundo rol (users.role2). El token lleva el rol activo
// (role) y la lista completa (roles); el usuario puede alternar entre ellos.
export const ROLES = [
  'admin', 'presidente', 'coordinador', 'fundador',
  'jefe_operaciones', 'jefe_personal', 'jefe_logistica', 'jefe_marketing',
  'jefe_enlaces', 'jefe_finanzas', 'voluntario', 'postulante',
];

/** Lista de roles de una fila de users (principal primero, sin duplicados). */
export function rolesDe(u) {
  return [...new Set([u?.role, u?.role2].filter(Boolean))];
}

/** Rol activo: el solicitado si el usuario lo tiene; si no, el principal. */
export function rolActivo(u, solicitado) {
  return rolesDe(u).includes(solicitado) ? solicitado : u?.role;
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Acceso no autorizado' });
    }
    next();
  };
}
