import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { query, initDb } from './src/server/db';
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;

const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (token == null) return res.sendStatus(401);

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  if (process.env.PGHOST) {
    await initDb();
  } else {
    console.warn('PGHOST not set. Skipping DB initialization.');
  }

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', dbConnected: !!process.env.PGHOST });
  });

  app.post('/api/signup', async (req, res) => {
    try {
      const { username, email, password, first_name, last_name } = req.body;
      const hashedPassword = await bcrypt.hash(password, 10);

      const result = await query(
        'INSERT INTO users (username, email, password_hash, first_name, last_name) VALUES ($1, $2, $3, $4, $5) RETURNING user_id, username, email, first_name, last_name, role',
        [username, email, hashedPassword, first_name, last_name]
      );

      const user = result.rows[0];
      const token = jwt.sign({ user_id: user.user_id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '24h' });

      res.json({ token, user });
    } catch (error: any) {
      console.error(error);
      if (error.code === '23505') {
        res.status(400).json({ error: 'Username or email already exists' });
      } else {
        res.status(500).json({ error: 'Database error' });
      }
    }
  });

  app.post('/api/login', async (req, res) => {
    try {
      const { email, password } = req.body;
      const result = await query('SELECT * FROM users WHERE email = $1', [email]);

      if (result.rows.length === 0) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const user = result.rows[0];
      const validPassword = await bcrypt.compare(password, user.password_hash);

      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = jwt.sign({ user_id: user.user_id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '24h' });

      delete user.password_hash;
      res.json({ token, user });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/user', authenticateToken, async (req: any, res: any) => {
    try {
      const result = await query(
        'SELECT user_id, username, email, first_name, last_name, phone_number, role, created_at FROM users WHERE user_id = $1',
        [req.user.user_id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      res.json(result.rows[0]);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.put('/api/user', authenticateToken, async (req: any, res: any) => {
    try {
      const { first_name, last_name, phone_number } = req.body;
      const result = await query(
        'UPDATE users SET first_name = $1, last_name = $2, phone_number = $3 WHERE user_id = $4 RETURNING user_id, username, email, first_name, last_name, phone_number, created_at',
        [first_name, last_name, phone_number, req.user.user_id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      res.json(result.rows[0]);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });


  app.put('/api/user/password', authenticateToken, async (req: any, res: any) => {
    await query('BEGIN');
    try {
      const { current_password, new_password } = req.body;

      const userResult = await query('SELECT password_hash FROM users WHERE user_id = $1', [req.user.user_id]);
      if (userResult.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      const validPassword = await bcrypt.compare(current_password, userResult.rows[0].password_hash);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid current password' });
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(new_password, salt);

      await query('UPDATE users SET password_hash = $1 WHERE user_id = $2', [hashedPassword, req.user.user_id]);
      await query('COMMIT');
      res.json({ message: 'Password updated successfully' });
    } catch (error) {
      await query('ROLLBACK');
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.put('/api/emergency-contacts/:contact_id', authenticateToken, async (req: any, res: any) => {
    try {
      const contact_id = parseInt(req.params.contact_id);
      const { full_name, relationship, phone_number, blood_type, email, address } = req.body;
      const result = await query(
        `UPDATE emergency_contacts
        SET full_name = $1, relationship = $2, phone_number = $3,
            blood_type = $4, email = $5, address = $6
        WHERE contact_id = $7 AND user_id = $8
        RETURNING *`,
        [full_name, relationship, phone_number, blood_type, email, address,
          contact_id, req.user.user_id]
      );
      if (result.rowCount === 0)
        return res.status(404).json({ error: 'Contact not found' });
      res.json(result.rows[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.delete('/api/emergency-contacts/:contact_id', authenticateToken, async (req: any, res: any) => {
    try {
      const contact_id = parseInt(req.params.contact_id);
      const result = await query(
        `DELETE FROM emergency_contacts WHERE contact_id = $1 AND user_id = $2`,
        [contact_id, req.user.user_id]
      );
      if (result.rowCount === 0)
        return res.status(404).json({ error: 'Contact not found' });
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/emergency-contacts', authenticateToken, async (req: any, res: any) => {
    try {
      const { full_name, relationship, phone_number, blood_type, email, address } = req.body;
      const result = await query(
        `INSERT INTO emergency_contacts
          (user_id, full_name, relationship, phone_number, blood_type, email, address)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [req.user.user_id, full_name, relationship, phone_number, blood_type, email, address]
      );
      res.json({ success: true, contact_id: result.rows[0].contact_id });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/emergency-contacts/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const result = await query(
        'SELECT * FROM emergency_contacts WHERE user_id = $1 ORDER BY full_name ASC',
        [req.user.user_id]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/medicines', authenticateToken, async (req: any, res: any) => {
    try {
      const result = await query(
        'SELECT * FROM medicine ORDER BY medicine_name ASC'
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/takes/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const result = await query(
        'SELECT * FROM get_user_medicines($1)',
        [req.user.user_id]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // COMMIT ROLLBACK
  app.post('/api/takes', authenticateToken, async (req: any, res: any) => {
    try {
      const {
        medicine_id, frequency, dosage,
        start_date, end_date, reminder_time, prescribed_by
      } = req.body;

      const medResult = await query(
        'SELECT medicine_name FROM medicine WHERE medicine_id = $1',
        [medicine_id]
      );
      if (medResult.rows.length === 0) {
        return res.status(404).json({ error: 'Medicine not found' });
      }
      const medicine_name = medResult.rows[0].medicine_name;

      await query('BEGIN');
      try {
        await query(
          `INSERT INTO takes
            (user_id, medicine_id, frequency, dosage,
              start_date, end_date, reminder_time, prescribed_by)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            req.user.user_id, medicine_id, frequency, dosage,
            start_date,
            end_date || null,
            reminder_time || null,
            prescribed_by || null
          ]
        );

        // Check if end_date is in the past
        const goalEndDate = end_date ? new Date(end_date) : null;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const isCompleted = goalEndDate && goalEndDate < today;

        await query(
          `INSERT INTO goals (user_id, goal_title, goal_type, priority_level, end_date, is_completed)
           VALUES ($1, $2, 'Health', 'High', $3, $4)`,
          [
            req.user.user_id,
            `Complete ${medicine_name} course`,
            isCompleted ? null : (end_date || null),
            isCompleted
          ]
        );
        await query('COMMIT');
        res.json({ success: true });
      } catch (txError) {
        await query('ROLLBACK');
        throw txError;
      }
    } catch (error: any) {
      console.error(error);
      const msg = error.message ?? '';
      if (msg.includes('format'))
        return res.status(400).json({ error: msg });
      if (msg.includes('after start'))
        return res.status(400).json({ error: msg });
      if (msg.includes('active course'))
        return res.status(400).json({ error: msg });
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.patch('/api/takes/dose/:userId/:medicineId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId, medicineId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      await query(
        'CALL mark_dose_taken($1::INT, $2::INT)',
        [req.user.user_id, parseInt(medicineId)]
      );
      res.json({ success: true });
    } catch (error: any) {
      console.error(error);
      const msg = error.message ?? '';
      if (msg.includes('already taken'))
        return res.status(400).json({ error: msg });
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.patch('/api/takes/complete/:userId/:medicineId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId, medicineId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      await query(
        'CALL mark_medicine_complete($1::INT, $2::INT)',
        [req.user.user_id, parseInt(medicineId)]
      );
      res.json({ success: true });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });
  // COMMIT ROLLBACK
  app.patch('/api/takes/complete-full/:medicineId', authenticateToken, async (req: any, res: any) => {
    try {
      const { medicineId } = req.params;
      const { mood_id, intensity_level, notes } = req.body;

      const medResult = await query(
        `SELECT t.*, m.medicine_name
         FROM takes t
         JOIN medicine m ON t.medicine_id = m.medicine_id
         WHERE t.user_id = $1 AND t.medicine_id = $2`,
        [req.user.user_id, parseInt(medicineId)]
      );
      if (medResult.rows.length === 0)
        return res.status(404).json({ error: 'Medicine course not found' });
      const medicineName = medResult.rows[0].medicine_name;

      await query('BEGIN');
      try {
        await query(
          'CALL mark_medicine_complete($1::INT, $2::INT)',
          [req.user.user_id, parseInt(medicineId)]
        );

        await query(
          `INSERT INTO goals (user_id, goal_title, goal_type, priority_level, is_completed, end_date)
           VALUES ($1, $2, 'Health', 'High', true, CURRENT_DATE)`,
          [req.user.user_id, `${medicineName} course completion`]
        );

        await query('COMMIT');
        res.json({ success: true, medicine: medicineName });
      } catch (txError) {
        await query('ROLLBACK');
        throw txError;
      }
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/classes', authenticateToken, async (req: any, res: any) => {
    try {
      const result = await query(
        'SELECT * FROM class_routine ORDER BY course_name'
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/semesters/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const result = await query(
        'SELECT * FROM get_user_semesters($1)',
        [req.user.user_id]
      );
      res.json(result.rows.map((r: any) => r.semester));
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/organizes/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const semester = req.query.semester as string;
      if (!semester)
        return res.status(400).json({ error: 'Semester is required' });
      const result = await query(
        'SELECT * FROM get_routine($1, $2)',
        [req.user.user_id, semester]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/organizes', authenticateToken, async (req: any, res: any) => {
    try {
      const {
        class_id, instructor,
        class_day, start_time, end_time, semester
      } = req.body;
      await query(
        `CALL upsert_class_slot(
          $1::INT, $2::INT, $3::VARCHAR,
          $4::VARCHAR, $5::TIME, $6::TIME, $7::VARCHAR
        )`,
        [req.user.user_id, class_id, instructor ?? null,
          class_day, start_time, end_time, semester]
      );
      res.json({ success: true });
    } catch (error: any) {
      console.error(error);
      const msg = error.message ?? '';
      if (msg.includes('format'))
        return res.status(400).json({ error: msg });
      if (msg.includes('after start'))
        return res.status(400).json({ error: msg });
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.delete('/api/organizes', authenticateToken, async (req: any, res: any) => {
    try {
      const { id } = req.body;
      await query(
        'CALL delete_class_slot($1::INT)',
        [id]
      );
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/movies', authenticateToken, async (req: any, res: any) => {
    try {
      const result = await query('SELECT * FROM movies ORDER BY title ASC');
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.patch('/api/watches/update/:watch_id', authenticateToken, async (req: any, res: any) => {
    try {
      const watch_id = parseInt(req.params.watch_id);
      const { status, watched_date, added_date } = req.body;
      const result = await query(
        `UPDATE watches
        SET status = $1, watched_date = $2, added_date = $3
        WHERE user_id = $4 AND watch_id = $5
        RETURNING *`,
        [status, watched_date, added_date, req.user.user_id, watch_id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Watch not found' });
      }
      res.json(result.rows[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/watches/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const result = await query(
        `SELECT m.watch_id, m.title, m.genre, m.release_year, m.imdb_rating, m.duration_minutes, 
                w.status, w.added_date, w.watched_date
         FROM movies m 
         JOIN watches w ON m.watch_id = w.watch_id 
         WHERE w.user_id = $1`,
        [req.user.user_id]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/watches', authenticateToken, async (req: any, res: any) => {
    try {
      const { watch_id, status, watched_date } = req.body;
      const result = await query(
        `INSERT INTO watches (user_id, watch_id, status, added_date, watched_date)
        VALUES ($1, $2, $3, CURRENT_DATE, $4)
        RETURNING *`,
        [req.user.user_id, watch_id, status, watched_date ?? null]
      );
      res.json({ success: true, watch_id, data: result.rows[0] });
    } catch (error) {
      console.error('Error adding watch:', error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/moods', authenticateToken, async (req: any, res: any) => {
    try {
      const result = await query('SELECT * FROM moods');
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/mood-status/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const result = await query(
        `SELECT ms.*, m.mood_type 
         FROM mood_status ms 
         JOIN moods m ON ms.mood_id = m.mood_id 
         WHERE ms.user_id = $1 
         ORDER BY ms.mood_date DESC, ms.logged_at DESC`,
        [req.user.user_id]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/mood-status', authenticateToken, async (req: any, res: any) => {
    try {
      const { mood_id, intensity_level, notes } = req.body;
      await query(
        'INSERT INTO mood_status (user_id, mood_id, intensity_level, notes) VALUES ($1, $2, $3, $4)',
        [req.user.user_id, mood_id, intensity_level, notes]
      );
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.patch('/api/mood-status/:id', authenticateToken, async (req: any, res: any) => {
    try {
      const { id } = req.params;
      const { mood_id, intensity_level, notes } = req.body;
      const result = await query(
        `UPDATE mood_status
        SET mood_id = $1,
            intensity_level = $2,
            notes = $3,
            logged_at = NOW()
        WHERE mood_status_id = $4 AND user_id = $5
        RETURNING *`,
        [mood_id, intensity_level, notes, id, req.user.user_id]
      );
      if (result.rows.length === 0)
        return res.status(404).json({ error: 'Mood entry not found' });
      res.json(result.rows[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/sleep/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const days = parseInt(req.query.days as string) || 30;
      const result = await query(
        `SELECT * FROM get_sleep_logs($1, $2)`,
        [req.user.user_id, days]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/sleep-summary/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const days = parseInt(req.query.days as string) || 30;
      const result = await query(
        `SELECT * FROM get_sleep_summary($1, $2)`,
        [req.user.user_id, days]
      );
      res.json(result.rows[0] ?? {});
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/sleep', authenticateToken, async (req: any, res: any) => {
    try {
      const { start_time, end_time, quality_score, notes } = req.body;
      const result = await query(
        `INSERT INTO sleep (user_id, start_time, end_time, quality_score, notes)
        VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [req.user.user_id, start_time, end_time, quality_score, notes]
      );
      res.json(result.rows[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/finance/summary/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const result = await query(
        `SELECT * FROM get_current_month_summary($1)`,
        [req.user.user_id]
      );
      res.json(result.rows[0] ?? {});
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/finance/income-monthly/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const year = parseInt(req.query.year as string) || new Date().getFullYear();
      const result = await query(
        `SELECT * FROM get_monthly_income($1, $2)`,
        [req.user.user_id, year]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/finance/expenses-monthly/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const year = parseInt(req.query.year as string) || new Date().getFullYear();
      const result = await query(
        `SELECT * FROM get_monthly_expenses($1, $2)`,
        [req.user.user_id, year]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/finance/category/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const year = parseInt(req.query.year as string) || new Date().getFullYear();
      const month = parseInt(req.query.month as string) || new Date().getMonth() + 1;
      const result = await query(
        `SELECT * FROM get_expense_by_category($1, $2, $3)`,
        [req.user.user_id, year, month]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/income', authenticateToken, async (req: any, res: any) => {
    try {
      const { amount, source, note } = req.body;
      const result = await query(
        `INSERT INTO income (user_id, amount, source, note)
        VALUES ($1, $2, $3, $4) RETURNING *`,
        [req.user.user_id, amount, source, note]
      );
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error(error);
      if (error.message?.includes('greater than zero'))
        return res.status(400).json({ error: 'Amount must be greater than zero' });
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/expenses', authenticateToken, async (req: any, res: any) => {
    try {
      const { amount, category, note } = req.body;
      const result = await query(
        `INSERT INTO expenses (user_id, amount, category, note)
        VALUES ($1, $2, $3, $4) RETURNING *`,
        [req.user.user_id, amount, category, note]
      );
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error(error);
      if (error.message?.includes('greater than zero'))
        return res.status(400).json({ error: 'Amount must be greater than zero' });
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/finance/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const [incomeRes, expenseRes] = await Promise.all([
        query('SELECT * FROM income WHERE user_id = $1 ORDER BY received_at DESC LIMIT 50', [req.user.user_id]),
        query('SELECT * FROM expenses WHERE user_id = $1 ORDER BY spent_at DESC LIMIT 50', [req.user.user_id])
      ]);
      res.json({ income: incomeRes.rows, expenses: expenseRes.rows });
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/workouts', authenticateToken, async (req: any, res: any) => {
    try {
      const result = await query(
        'SELECT * FROM workouts ORDER BY muscle_group, workout_name'
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/workout-summary/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const [summaryRes, streakRes] = await Promise.all([
        query('SELECT * FROM get_workout_summary($1)', [req.user.user_id]),
        query('SELECT get_workout_streak($1) AS streak', [req.user.user_id])
      ]);
      res.json({
        ...summaryRes.rows[0],
        streak: streakRes.rows[0]?.streak ?? 0
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/workout-chart/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const days = parseInt(req.query.days as string) || 7;
      const workout_id = req.query.workout_id
        ? parseInt(req.query.workout_id as string)
        : null;
      const result = await query(
        'SELECT * FROM get_workout_chart($1, $2, $3)',
        [req.user.user_id, days, workout_id]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/workout-sessions/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const result = await query(
        `SELECT ws.*, w.workout_name, w.muscle_group, w.workout_type
        FROM workout_session ws
        JOIN workouts w ON ws.workout_id = w.workout_id
        WHERE ws.user_id = $1
        ORDER BY ws.workout_date DESC, ws.completed_at DESC`,
        [req.user.user_id]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/workout-sessions', authenticateToken, async (req: any, res: any) => {
    try {
      const {
        workout_id, reps, sets,
        weight_kg, duration_minutes, workout_date, notes
      } = req.body;
      await query(
        `CALL log_workout_session($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          req.user.user_id,
          workout_id,
          reps ?? null,
          sets ?? null,
          weight_kg ?? null,
          duration_minutes ?? null,
          workout_date ?? new Date().toISOString().split('T')[0],
          notes ?? null
        ]
      );
      res.json({ success: true });
    } catch (error: any) {
      console.error(error);
      const msg = error.message ?? '';
      if (msg.includes('future'))
        return res.status(400).json({ error: 'Workout date cannot be in the future' });
      if (msg.includes('greater than zero'))
        return res.status(400).json({ error: msg });
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/goals', authenticateToken, async (req: any, res: any) => {
    try {
      const { goal_title, goal_type, priority_level, end_date } = req.body;
      const result = await query(
        `INSERT INTO goals (user_id, goal_title, goal_type, priority_level, end_date)
        VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [req.user.user_id, goal_title, goal_type, priority_level, end_date || null]
      );
      res.json(result.rows[0]);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.patch('/api/goals/:goal_id', authenticateToken, async (req: any, res: any) => {
    try {
      const { goal_id } = req.params;
      const { end_date, toggle_complete } = req.body;

      await query('BEGIN');
      try {
        let result;

        if (toggle_complete) {
          result = await query(
            `UPDATE goals
            SET is_completed = NOT COALESCE(is_completed, false),
                completed_at = CASE 
                  WHEN NOT COALESCE(is_completed, false) THEN NOW()
                  ELSE NULL
                END
            WHERE goal_id = $1 AND user_id = $2
            RETURNING *`,
            [parseInt(goal_id), req.user.user_id]
          );
        }

        if (end_date) {
          result = await query(
            `UPDATE goals
            SET end_date = $1
            WHERE goal_id = $2 AND user_id = $3
            RETURNING *`,
            [end_date, parseInt(goal_id), req.user.user_id]
          );
        }
        await query('COMMIT');
        res.json(result?.rows[0] ?? { success: true });
      } catch (txError) {
        await query('ROLLBACK');
        throw txError;
      }
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.delete('/api/goals/:goal_id', authenticateToken, async (req: any, res: any) => {
    try {
      const { goal_id } = req.params;
      const result = await query(
        `DELETE FROM goals WHERE goal_id = $1 AND user_id = $2`,
        [parseInt(goal_id), req.user.user_id]
      );
      if (result.rowCount === 0)
        return res.status(404).json({ error: 'Goal not found' });
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/goals/:userId', authenticateToken, async (req: any, res: any) => {
    try {
      const { userId } = req.params;
      if (parseInt(userId) !== req.user.user_id) return res.sendStatus(403);
      const result = await query(
        `SELECT * FROM goals WHERE user_id = $1
        ORDER BY
          CASE priority_level
            WHEN 'Critical' THEN 1
            WHEN 'High' THEN 2
            WHEN 'Medium' THEN 3
            WHEN 'Low' THEN 4
          END,
          end_date ASC NULLS LAST`,
        [req.user.user_id]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  const requireAdmin = (req: any, res: any, next: any) => {
    if (req.user?.role !== 'admin') return res.sendStatus(403);
    next();
  };

  app.post('/api/admin/movies', authenticateToken, requireAdmin, async (req, res) => {
    try {
      const { title, genre, imdb_rating, duration_minutes, release_year } = req.body;
      const result = await query(
        `INSERT INTO movies (title, genre, imdb_rating, duration_minutes, release_year)
        VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [title, genre, imdb_rating || null, duration_minutes || null, release_year || null]
      );
      res.json(result.rows[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.delete('/api/admin/movies/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
      const result = await query(
        'DELETE FROM movies WHERE watch_id = $1 RETURNING *',
        [parseInt(req.params.id)]
      );
      if (result.rowCount === 0) return res.status(404).json({ error: 'Movie not found' });
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/admin/workouts', authenticateToken, requireAdmin, async (req, res) => {
    try {
      const { workout_name, muscle_group, equipment, workout_type } = req.body;
      const result = await query(
        `INSERT INTO workouts (workout_name, muscle_group, equipment, workout_type)
        VALUES ($1, $2, $3, $4) RETURNING *`,
        [workout_name, muscle_group || null, equipment || null, workout_type]
      );
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error(error);
      if (error.code === '23505') return res.status(400).json({ error: 'Workout name already exists' });
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.delete('/api/admin/workouts/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
      const result = await query(
        'DELETE FROM workouts WHERE workout_id = $1 RETURNING *',
        [parseInt(req.params.id)]
      );
      if (result.rowCount === 0) return res.status(404).json({ error: 'Workout not found' });
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/admin/classes', authenticateToken, requireAdmin, async (req, res) => {
    try {
      const { course_name, course_code, credit, class_type, room_number, building_name } = req.body;
      const result = await query(
        `INSERT INTO class_routine (course_name, course_code, credit, class_type, room_number, building_name)
        VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [course_name, course_code, parseInt(credit), class_type, room_number || null, building_name || null]
      );
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error(error);
      if (error.code === '23505') return res.status(400).json({ error: 'Course code already exists' });
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.delete('/api/admin/classes/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
      const result = await query(
        'DELETE FROM class_routine WHERE class_id = $1 RETURNING *',
        [parseInt(req.params.id)]
      );
      if (result.rowCount === 0) return res.status(404).json({ error: 'Class not found' });
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/admin/medicines', authenticateToken, requireAdmin, async (req, res) => {
    try {
      const { medicine_name, medicine_type, description } = req.body;
      const result = await query(
        `INSERT INTO medicine (medicine_name, medicine_type, description)
        VALUES ($1, $2, $3) RETURNING *`,
        [medicine_name, medicine_type, description || null]
      );
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error(error);
      if (error.code === '23505') return res.status(400).json({ error: 'Medicine already exists' });
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.delete('/api/admin/medicines/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
      const result = await query(
        'DELETE FROM medicine WHERE medicine_id = $1 RETURNING *',
        [parseInt(req.params.id)]
      );
      if (result.rowCount === 0) return res.status(404).json({ error: 'Medicine not found' });
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // COMMIT ROLLBACK
  app.delete('/api/user/account', authenticateToken, async (req: any, res: any) => {
    try {
      const { password } = req.body;

      const userResult = await query(
        'SELECT password_hash FROM users WHERE user_id = $1',
        [req.user.user_id]
      );
      if (userResult.rows.length === 0)
        return res.status(404).json({ error: 'User not found' });

      const validPassword = await bcrypt.compare(password, userResult.rows[0].password_hash);
      if (!validPassword)
        return res.status(401).json({ error: 'Incorrect password' });

      await query('BEGIN');
      try {
        await query('DELETE FROM workout_session WHERE user_id = $1', [req.user.user_id]);
        await query('DELETE FROM sleep WHERE user_id = $1', [req.user.user_id]);
        await query('DELETE FROM mood_status WHERE user_id = $1', [req.user.user_id]);
        await query('DELETE FROM goals WHERE user_id = $1', [req.user.user_id]);
        await query('DELETE FROM takes WHERE user_id = $1', [req.user.user_id]);
        await query('DELETE FROM income WHERE user_id = $1', [req.user.user_id]);
        await query('DELETE FROM expenses WHERE user_id = $1', [req.user.user_id]);
        await query('DELETE FROM emergency_contacts WHERE user_id = $1', [req.user.user_id]);
        await query('DELETE FROM organizes WHERE user_id = $1', [req.user.user_id]);
        await query('DELETE FROM watches WHERE user_id = $1', [req.user.user_id]);
        await query('DELETE FROM users WHERE user_id = $1', [req.user.user_id]);

        await query('COMMIT');
        res.json({ success: true });
      } catch (txError) {
        await query('ROLLBACK');
        throw txError;
      }
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();