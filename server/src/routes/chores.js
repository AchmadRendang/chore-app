import { Router } from 'express';
import db from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/roleCheck.js';

const router = Router();

// Get chores for a given month
router.get('/', authenticateToken, (req, res) => {
  const { month, year } = req.query;
  const m = parseInt(month);
  const y = parseInt(year);

  if (!m || !y || m < 1 || m > 12) {
    return res.status(400).json({ error: 'Valid month (1-12) and year are required' });
  }

  // Generate missing instances for recurring chores in this month
  generateInstancesForMonth(y, m);

  const startDate = `${y}-${String(m).padStart(2, '0')}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const endDate = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const instances = db.prepare(`
    SELECT
      ci.id as instance_id,
      ci.date,
      ci.status,
      ci.completed_at,
      ci.completed_by,
      c.id as chore_id,
      c.title,
      c.description,
      c.assigned_to,
      c.is_recurring,
      c.recurrence_type,
      c.created_by,
      u.display_name as assignee_name,
      u.color as assignee_color
    FROM chore_instances ci
    JOIN chores c ON ci.chore_id = c.id
    LEFT JOIN users u ON c.assigned_to = u.id
    WHERE ci.date BETWEEN ? AND ?
    ORDER BY ci.date, c.title
  `).all(startDate, endDate);

  res.json(instances);
});

// Create a new chore (admin only)
router.post('/', authenticateToken, requireAdmin, (req, res) => {
  const { title, description, assigned_to, is_recurring, recurrence_type, recurrence_day, start_date, end_date } = req.body;

  if (!title || !start_date) {
    return res.status(400).json({ error: 'Title and start date are required' });
  }

  if (!assigned_to) {
    return res.status(400).json({ error: 'Task must be assigned to a member' });
  }

  const result = db.prepare(`
    INSERT INTO chores (title, description, assigned_to, is_recurring, recurrence_type, recurrence_day, start_date, end_date, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    title,
    description || '',
    assigned_to || null,
    is_recurring ? 1 : 0,
    is_recurring ? recurrence_type : null,
    is_recurring ? recurrence_day : null,
    start_date,
    end_date || null,
    req.user.id
  );

  const choreId = result.lastInsertRowid;

  if (!is_recurring) {
    // Single chore: create one instance on start_date
    db.prepare('INSERT INTO chore_instances (chore_id, date) VALUES (?, ?)').run(choreId, start_date);
  } else {
    // Generate instances for the month of start_date
    const d = new Date(start_date);
    generateInstancesForChore(choreId, d.getFullYear(), d.getMonth() + 1);
  }

  const chore = db.prepare('SELECT * FROM chores WHERE id = ?').get(choreId);
  res.status(201).json(chore);
});

// Update a chore (admin only)
router.put('/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const chore = db.prepare('SELECT * FROM chores WHERE id = ?').get(id);

  if (!chore) {
    return res.status(404).json({ error: 'Chore not found' });
  }

  const { title, description, assigned_to, is_recurring, recurrence_type, recurrence_day, start_date, end_date } = req.body;

  db.prepare(`
    UPDATE chores SET title = ?, description = ?, assigned_to = ?, is_recurring = ?, recurrence_type = ?, recurrence_day = ?, start_date = ?, end_date = ?
    WHERE id = ?
  `).run(
    title ?? chore.title,
    description ?? chore.description,
    assigned_to !== undefined ? assigned_to : chore.assigned_to,
    is_recurring !== undefined ? (is_recurring ? 1 : 0) : chore.is_recurring,
    recurrence_type ?? chore.recurrence_type,
    recurrence_day ?? chore.recurrence_day,
    start_date ?? chore.start_date,
    end_date !== undefined ? end_date : chore.end_date,
    id
  );

  // If recurrence changed, regenerate instances (remove future pending ones, regenerate)
  if (is_recurring !== undefined || recurrence_type !== undefined || recurrence_day !== undefined) {
    db.prepare("DELETE FROM chore_instances WHERE chore_id = ? AND status = 'pending'").run(id);
    const updated = db.prepare('SELECT * FROM chores WHERE id = ?').get(id);
    if (updated.is_recurring) {
      const d = new Date(updated.start_date);
      generateInstancesForChore(id, d.getFullYear(), d.getMonth() + 1);
    } else if (!updated.is_recurring) {
      // Ensure at least one instance exists for a non-recurring chore
      const existing = db.prepare('SELECT id FROM chore_instances WHERE chore_id = ?').get(id);
      if (!existing) {
        db.prepare('INSERT INTO chore_instances (chore_id, date) VALUES (?, ?)').run(id, updated.start_date);
      }
    }
  }

  const updated = db.prepare('SELECT * FROM chores WHERE id = ?').get(id);
  res.json(updated);
});

// Delete a chore (admin only)
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const chore = db.prepare('SELECT * FROM chores WHERE id = ?').get(id);

  if (!chore) {
    return res.status(404).json({ error: 'Chore not found' });
  }

  db.prepare('DELETE FROM chores WHERE id = ?').run(id);
  res.json({ success: true });
});

// Toggle chore instance completion (admin or assigned user only)
router.patch('/instances/:id/toggle', authenticateToken, (req, res) => {
  const { id } = req.params;
  const instance = db.prepare('SELECT * FROM chore_instances WHERE id = ?').get(id);

  if (!instance) {
    return res.status(404).json({ error: 'Chore instance not found' });
  }

  // Non-admin users can only toggle chores assigned to them
  if (req.user.role !== 'admin') {
    const chore = db.prepare('SELECT assigned_to FROM chores WHERE id = ?').get(instance.chore_id);
    if (!chore || chore.assigned_to !== req.user.id) {
      return res.status(403).json({ error: 'You can only check off chores assigned to you' });
    }
  }

  if (instance.status === 'pending') {
    db.prepare(
      "UPDATE chore_instances SET status = 'completed', completed_at = datetime('now'), completed_by = ? WHERE id = ?"
    ).run(req.user.id, id);
  } else {
    db.prepare(
      "UPDATE chore_instances SET status = 'pending', completed_at = NULL, completed_by = NULL WHERE id = ?"
    ).run(id);
  }

  const updated = db.prepare('SELECT * FROM chore_instances WHERE id = ?').get(id);
  res.json(updated);
});

// --- Recurrence helpers ---

function generateInstancesForMonth(year, month) {
  const recurringChores = db.prepare('SELECT * FROM chores WHERE is_recurring = 1').all();
  for (const chore of recurringChores) {
    generateInstancesForChore(chore.id, year, month);
  }
}

function generateInstancesForChore(choreId, year, month) {
  const chore = db.prepare('SELECT * FROM chores WHERE id = ?').get(choreId);
  if (!chore || !chore.is_recurring) return;

  const startDate = new Date(chore.start_date);
  const endDate = chore.end_date ? new Date(chore.end_date) : null;
  const lastDay = new Date(year, month, 0).getDate();

  const insertStmt = db.prepare(
    'INSERT OR IGNORE INTO chore_instances (chore_id, date) VALUES (?, ?)'
  );

  const insertMany = db.transaction((dates) => {
    for (const date of dates) {
      insertStmt.run(choreId, date);
    }
  });

  const dates = [];

  for (let day = 1; day <= lastDay; day++) {
    const current = new Date(year, month - 1, day);
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    // Skip dates before start or after end
    if (current < new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate())) continue;
    if (endDate && current > endDate) continue;

    switch (chore.recurrence_type) {
      case 'daily':
        dates.push(dateStr);
        break;
      case 'weekly':
        if (current.getDay() === chore.recurrence_day) {
          dates.push(dateStr);
        }
        break;
      case 'monthly':
        if (day === chore.recurrence_day) {
          dates.push(dateStr);
        }
        break;
    }
  }

  insertMany(dates);
}

export default router;
