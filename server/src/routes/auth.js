import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../db.js';
import { authenticateToken, generateToken, JWT_SECRET } from '../middleware/auth.js';

const router = Router();

// Check if any users exist (for first-time setup)
router.get('/setup-status', (req, res) => {
  const count = db.prepare('SELECT COUNT(*) as count FROM users').get();
  res.json({ needsSetup: count.count === 0 });
});

// Register - first user becomes admin, rest require admin
router.post('/register', (req, res) => {
  const { username, password, display_name } = req.body;

  if (!username || !password || !display_name) {
    return res.status(400).json({ error: 'Username, password, and display name are required' });
  }

  const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existingUser) {
    return res.status(409).json({ error: 'Username already exists' });
  }

  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
  const isFirstUser = userCount.count === 0;

  // If not the first user, require admin authentication
  if (!isFirstUser) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'Admin authentication required to register new users' });
    }
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      if (decoded.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
      }
    } catch {
      return res.status(403).json({ error: 'Invalid token' });
    }
  }

  const password_hash = bcrypt.hashSync(password, 10);
  const role = isFirstUser ? 'admin' : (req.body.role || 'member');
  const color = req.body.color || getRandomColor();

  const result = db.prepare(
    'INSERT INTO users (username, password_hash, display_name, role, color) VALUES (?, ?, ?, ?, ?)'
  ).run(username, password_hash, display_name, role, color);

  const user = db.prepare('SELECT id, username, display_name, role, color FROM users WHERE id = ?').get(result.lastInsertRowid);
  const tokenStr = generateToken(user);

  res.status(201).json({ user, token: tokenStr });
});

// Login
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  if (!bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = generateToken(user);
  const { password_hash, ...safeUser } = user;
  res.json({ user: safeUser, token });
});

// Get current user
router.get('/me', authenticateToken, (req, res) => {
  const user = db.prepare('SELECT id, username, display_name, role, color, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json(user);
});

function getRandomColor() {
  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];
  return colors[Math.floor(Math.random() * colors.length)];
}

export default router;
