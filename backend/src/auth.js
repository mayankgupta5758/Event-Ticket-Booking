const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { HttpError } = require('./errors');

const SECRET = process.env.JWT_SECRET || 'dev-only-secret';

// Anyone whose email is listed in ADMIN_EMAILS gets the admin role on sign-up.
function isAdminEmail(email) {
  const admins = (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase());
  return admins.includes(email);
}

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, SECRET, { expiresIn: '8h' });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function register(db, { name, email, password }) {
  if (!name || !email || !password) throw new HttpError(400, 'Name, email and password are required');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');

  const cleanEmail = String(email).trim().toLowerCase();
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(cleanEmail)) {
    throw new HttpError(409, 'That email is already registered');
  }

  const role = isAdminEmail(cleanEmail) ? 'admin' : 'user';
  const hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(name, cleanEmail, hash, role);

  const user = { id: info.lastInsertRowid, name, email: cleanEmail, role };
  return { token: signToken(user), user: publicUser(user) };
}

function login(db, { email, password }) {
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').trim().toLowerCase());
  if (!user || !bcrypt.compareSync(String(password || ''), user.password_hash)) {
    throw new HttpError(401, 'Wrong email or password');
  }
  return { token: signToken(user), user: publicUser(user) };
}

// Express middleware: reads the Bearer token and sets req.user.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    next(new HttpError(401, 'Please log in first'));
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return next(new HttpError(403, 'Admins only'));
  next();
}

module.exports = { register, login, requireAuth, requireAdmin };
