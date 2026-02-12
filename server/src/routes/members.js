import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/roleCheck.js';

const router = Router();

// List all members
router.get('/', authenticateToken, (req, res) => {
  const members = db.prepare(
    'SELECT id, username, display_name, role, color, created_at FROM users ORDER BY display_name'
  ).all();
  res.json(members);
});

// Add a new member (admin only)
router.post('/', authenticateToken, requireAdmin, (req, res) => {
  const { username, password, display_name, role, color } = req.body;

  if (!username || !password || !display_name) {
    return res.status(400).json({ error: 'Username, password, and display name are required' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.status(409).json({ error: 'Username already exists' });
  }

  const password_hash = bcrypt.hashSync(password, 10);
  const result = db.prepare(
    'INSERT INTO users (username, password_hash, display_name, role, color) VALUES (?, ?, ?, ?, ?)'
  ).run(username, password_hash, display_name, role || 'member', color || getRandomColor());

  const member = db.prepare(
    'SELECT id, username, display_name, role, color, created_at FROM users WHERE id = ?'
  ).get(result.lastInsertRowid);

  res.status(201).json(member);
});

// Update a member (admin only)
router.put('/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { display_name, role, color } = req.body;

  const member = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
  if (!member) {
    return res.status(404).json({ error: 'Member not found' });
  }

  const updates = [];
  const values = [];

  if (display_name) { updates.push('display_name = ?'); values.push(display_name); }
  if (role) { updates.push('role = ?'); values.push(role); }
  if (color) { updates.push('color = ?'); values.push(color); }

  if (updates.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  values.push(id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);

  const updated = db.prepare(
    'SELECT id, username, display_name, role, color, created_at FROM users WHERE id = ?'
  ).get(id);

  res.json(updated);
});

// Delete a member (admin only)
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;

  if (parseInt(id) === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete yourself' });
  }

  const member = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
  if (!member) {
    return res.status(404).json({ error: 'Member not found' });
  }

  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ success: true });
});

function getRandomColor() {
  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];
  return colors[Math.floor(Math.random() * colors.length)];
}

export default router;
