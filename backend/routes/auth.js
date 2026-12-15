import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db.js';
import { verifyToken, rolesDe, rolActivo } from '../middleware/auth.js';

// Emite el token con el rol activo y la lista de roles del usuario.
function sesion(user, role) {
  const roles = rolesDe(user);
  const token = jwt.sign(
    { id: user.id, email: user.email, role, roles, nombre: user.nombre },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
  return { token, user: { id: user.id, nombre: user.nombre, email: user.email, role, roles } };
}

export function crearRouterAuth(pool) {
const router = Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email y contraseña requeridos' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE email = ? AND activo = 1',
      [email]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    res.json(sesion(user, user.role));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

// GET /api/auth/me — devuelve el rol activo del token (si el usuario aún lo tiene)
router.get('/me', verifyToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nombre, email, role, role2, created_at FROM users WHERE id = ? AND activo = 1',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    const u = rows[0];
    res.json({ id: u.id, nombre: u.nombre, email: u.email, created_at: u.created_at,
      role: rolActivo(u, req.user.role), roles: rolesDe(u) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

// POST /api/auth/cambiar-rol — alterna el rol activo entre los roles del usuario
router.post('/cambiar-rol', verifyToken, async (req, res) => {
  try {
    const [[u]] = await pool.query('SELECT * FROM users WHERE id = ? AND activo = 1', [req.user.id]);
    if (!u) return res.status(404).json({ error: 'Usuario no encontrado' });
    const role = String(req.body?.role || '');
    if (!rolesDe(u).includes(role)) return res.status(403).json({ error: 'No tiene asignado ese rol' });
    res.json(sesion(u, role));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

// POST /api/auth/register (solo admin puede crear voluntarios)
router.post('/register', verifyToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Solo administradores pueden registrar usuarios' });
  }

  const { nombre, email, password, role = 'voluntario' } = req.body;
  if (!nombre || !email || !password) {
    return res.status(400).json({ error: 'Nombre, email y contraseña son requeridos' });
  }

  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'El email ya está registrado' });
    }

    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      'INSERT INTO users (nombre, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [nombre, email, hash, role]
    );

    res.status(201).json({ id: result.insertId, nombre, email, role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

return router;
}
export default crearRouterAuth(pool);
