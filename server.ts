// ISSUES IN SLEEP LOGIC, WILL SEE LATER
//
//
//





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

  // Initialize DB if PGHOST is provided
  if (process.env.PGHOST) {
    await initDb();
  } else {
    console.warn('PGHOST not set. Skipping DB initialization.');
  }

  // --- API Routes ---
  
  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', dbConnected: !!process.env.PGHOST });
  });

  // Auth Routes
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
      
      // Remove password_hash from response
      delete user.password_hash;
      res.json({ token, user });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Get current user
  app.get('/api/user', authenticateToken, async (req: any, res: any) => {
    try {
      const result = await query('SELECT user_id, username, email, first_name, last_name, phone_number, role, created_at FROM users WHERE user_id = $1', [req.user.user_id]);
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
    try {
      const { current_password, new_password } = req.body;
      
      const userResult = await query('SELECT password_hash FROM users WHERE user_id = $1', [req.user.user_id]);
      if (userResult.rows.length === 0) return res.status(404).json({ error: 'User not found' });
      
      const validPassword = await bcrypt.compare(current_password, userResult.rows[0].password_hash);
      if (!validPassword) return res.status(401).json({ error: 'Invalid current password' });
      
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(new_password, salt);
      
      await query('UPDATE users SET password_hash = $1 WHERE user_id = $2', [hashedPassword, req.user.user_id]);
      res.json({ message: 'Password updated successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Emergency Contacts
  // PUT and DELETE must come BEFORE GET /:userId to avoid route conflicts
  app.put('/api/emergency-contacts/:contact_id', async (req, res) => {
    try {
      const contact_id = parseInt(req.params.contact_id);
      const { user_id, full_name, relationship, phone_number, blood_type, email, address } = req.body;
      const result = await query(
        `UPDATE emergency_contacts
        SET full_name = $1, relationship = $2, phone_number = $3,
            blood_type = $4, email = $5, address = $6
        WHERE contact_id = $7 AND user_id = $8
        RETURNING *`,
        [full_name, relationship, phone_number, blood_type, email, address,
        contact_id, parseInt(user_id)]
      );
      if (result.rowCount === 0)
        return res.status(404).json({ error: 'Contact not found' });
      res.json(result.rows[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.delete('/api/emergency-contacts/:contact_id', async (req, res) => {
    try {
      const contact_id = parseInt(req.params.contact_id);
      const { user_id } = req.body;
      const result = await query(
        `DELETE FROM emergency_contacts WHERE contact_id = $1 AND user_id = $2`,
        [contact_id, parseInt(user_id)]
      );
      if (result.rowCount === 0)
        return res.status(404).json({ error: 'Contact not found' });
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/emergency-contacts', async (req, res) => {
    try {
      const { user_id, full_name, relationship, phone_number, blood_type, email, address } = req.body;
      const result = await query(
        `INSERT INTO emergency_contacts
          (user_id, full_name, relationship, phone_number, blood_type, email, address)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [user_id, full_name, relationship, phone_number, blood_type, email, address]
      );
      res.json({ success: true, contact_id: result.rows[0].contact_id });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // GET comes last — wildcard /:userId must be after specific routes
  app.get('/api/emergency-contacts/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const result = await query(
        'SELECT * FROM emergency_contacts WHERE user_id = $1 ORDER BY full_name ASC',
        [userId]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Medicines & Takes
  app.get('/api/medicines', async (req, res) => {
    try {
      const result = await query(
        'SELECT * FROM medicine ORDER BY medicine_name ASC'
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/takes/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const result = await query(
        'SELECT * FROM get_user_medicines($1)',
        [parseInt(userId)]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/takes', async (req, res) => {
    try {
      const {
        user_id, medicine_id, frequency, dosage,
        start_date, end_date, reminder_time, prescribed_by
      } = req.body;
      await query(
        `INSERT INTO takes
          (user_id, medicine_id, frequency, dosage,
            start_date, end_date, reminder_time, prescribed_by)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          user_id, medicine_id, frequency, dosage,
          start_date,
          end_date      || null,
          reminder_time || null,
          prescribed_by || null
        ]
      );
      res.json({ success: true });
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

  app.patch('/api/takes/dose/:userId/:medicineId', async (req, res) => {
    try {
      const { userId, medicineId } = req.params;
      await query(
        'CALL mark_dose_taken($1::INT, $2::INT)',
        [parseInt(userId), parseInt(medicineId)]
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

  app.patch('/api/takes/complete/:userId/:medicineId', async (req, res) => {
    try {
      const { userId, medicineId } = req.params;
      await query(
        'CALL mark_medicine_complete($1::INT, $2::INT)',
        [parseInt(userId), parseInt(medicineId)]
      );
      res.json({ success: true });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });
  

  // Classes & Organizes
  app.get('/api/classes', async (req, res) => {
    try {
      const result = await query(
        'SELECT * FROM class_routine ORDER BY course_name'
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  // GET semesters for a user
  app.get('/api/semesters/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const result = await query(
        'SELECT * FROM get_user_semesters($1)',
        [parseInt(userId)]
      );
      res.json(result.rows.map((r: any) => r.semester));
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  // GET routine for a user + semester
  app.get('/api/organizes/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const semester   = req.query.semester as string;
      if (!semester)
        return res.status(400).json({ error: 'Semester is required' });
      const result = await query(
        'SELECT * FROM get_routine($1, $2)',
        [parseInt(userId), semester]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  // POST upsert a class slot
  app.post('/api/organizes', async (req, res) => {
    try {
      const {
        user_id, class_id, instructor,
        class_day, start_time, end_time, semester
      } = req.body;
      await query(
        `CALL upsert_class_slot(
          $1::INT, $2::INT, $3::VARCHAR,
          $4::VARCHAR, $5::TIME, $6::TIME, $7::VARCHAR
        )`,
        [user_id, class_id, instructor ?? null,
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

  app.delete('/api/organizes', async (req, res) => {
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

  // Movies & Watches
  app.get('/api/movies', async (req, res) => {
    try {
      const result = await query('SELECT * FROM movies ORDER BY title ASC');
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.patch('/api/watches/update/:watch_id', async (req, res) => {
    try {
      const watch_id = parseInt(req.params.watch_id);
      const { status, user_id, watched_date, added_date } = req.body;

      const result = await query(
        `UPDATE watches
        SET status = $1, watched_date = $2, added_date = $3
        WHERE user_id = $4 AND watch_id = $5
        RETURNING *`,
        [status, watched_date, added_date, parseInt(user_id), watch_id]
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

  app.get('/api/watches/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const result = await query(
        `SELECT m.watch_id, m.title, m.genre, m.release_year, m.imdb_rating, m.duration_minutes, 
                w.status, w.added_date, w.watched_date
         FROM movies m 
         JOIN watches w ON m.watch_id = w.watch_id 
         WHERE w.user_id = $1`,
        [userId]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/watches', async (req, res) => {
    try {
      const { user_id, watch_id, status, watched_date } = req.body;
      const result = await query(
        `INSERT INTO watches (user_id, watch_id, status, added_date, watched_date)
        VALUES ($1, $2, $3, CURRENT_DATE, $4)
        RETURNING *`,
        [user_id, watch_id, status, watched_date ?? null]
      );
      
      res.json({ success: true, watch_id, data: result.rows[0] });
    } catch (error) {
      console.error('Error adding watch:', error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Moods
  app.get('/api/moods', async (req, res) => {
    try {
      const result = await query('SELECT * FROM moods');
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.get('/api/mood-status/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const result = await query(
        `SELECT ms.*, m.mood_type 
         FROM mood_status ms 
         JOIN moods m ON ms.mood_id = m.mood_id 
         WHERE ms.user_id = $1 
         ORDER BY ms.mood_date DESC, ms.logged_at DESC`,
        [userId]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/mood-status', async (req, res) => {
    try {
      const { user_id, mood_id, intensity_level, notes } = req.body;
      await query(
        'INSERT INTO mood_status (user_id, mood_id, intensity_level, notes) VALUES ($1, $2, $3, $4)',
        [user_id, mood_id, intensity_level, notes]
      );
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.patch('/api/mood-status/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { mood_id, intensity_level, notes } = req.body;

      const result = await query(
        `UPDATE mood_status
        SET mood_id = $1,
            intensity_level = $2,
            notes = $3,
            logged_at = NOW()
        WHERE mood_status_id = $4
        RETURNING *`,
        [mood_id, intensity_level, notes, id]
      );

      res.json(result.rows[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Sleep
  // GET sleep logs using function
  app.get('/api/sleep/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const days = parseInt(req.query.days as string) || 30;
      const result = await query(
        `SELECT * FROM get_sleep_logs($1, $2)`,
        [parseInt(userId), days]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // GET sleep summary stats
  app.get('/api/sleep-summary/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const days = parseInt(req.query.days as string) || 30;
      const result = await query(
        `SELECT * FROM get_sleep_summary($1, $2)`,
        [parseInt(userId), days]
      );
      res.json(result.rows[0] ?? {});
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // POST new sleep log
  app.post('/api/sleep', async (req, res) => {
    try {
      const { user_id, start_time, end_time, quality_score, notes } = req.body;
      const result = await query(
        `INSERT INTO sleep (user_id, start_time, end_time, quality_score, notes)
        VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [user_id, start_time, end_time, quality_score, notes]
      );
      res.json(result.rows[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  
  // Finance (Income & Expenses)
  // GET current month summary
  app.get('/api/finance/summary/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const result = await query(
        `SELECT * FROM get_current_month_summary($1)`,
        [parseInt(userId)]
      );
      res.json(result.rows[0] ?? {});
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // GET monthly income for year
  app.get('/api/finance/income-monthly/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const year = parseInt(req.query.year as string) || new Date().getFullYear();
      const result = await query(
        `SELECT * FROM get_monthly_income($1, $2)`,
        [parseInt(userId), year]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // GET monthly expenses for year
  app.get('/api/finance/expenses-monthly/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const year = parseInt(req.query.year as string) || new Date().getFullYear();
      const result = await query(
        `SELECT * FROM get_monthly_expenses($1, $2)`,
        [parseInt(userId), year]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // GET expense breakdown by category
  app.get('/api/finance/category/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const year  = parseInt(req.query.year  as string) || new Date().getFullYear();
      const month = parseInt(req.query.month as string) || new Date().getMonth() + 1;
      const result = await query(
        `SELECT * FROM get_expense_by_category($1, $2, $3)`,
        [parseInt(userId), year, month]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // POST income
  app.post('/api/income', async (req, res) => {
    try {
      const { user_id, amount, source, note } = req.body;
      const result = await query(
        `INSERT INTO income (user_id, amount, source, note)
        VALUES ($1, $2, $3, $4) RETURNING *`,
        [user_id, amount, source, note]
      );
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error(error);
      if (error.message?.includes('greater than zero'))
        return res.status(400).json({ error: 'Amount must be greater than zero' });
      res.status(500).json({ error: 'Database error' });
    }
  });

  // POST expense
  app.post('/api/expenses', async (req, res) => {
    try {
      const { user_id, amount, category, note } = req.body;
      const result = await query(
        `INSERT INTO expenses (user_id, amount, category, note)
        VALUES ($1, $2, $3, $4) RETURNING *`,
        [user_id, amount, category, note]
      );
      res.json(result.rows[0]);
    } catch (error: any) {
      console.error(error);
      if (error.message?.includes('greater than zero'))
        return res.status(400).json({ error: 'Amount must be greater than zero' });
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Keep old route for backward compat but use summary function
  app.get('/api/finance/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const [incomeRes, expenseRes] = await Promise.all([
        query('SELECT * FROM income WHERE user_id = $1 ORDER BY received_at DESC LIMIT 50', [userId]),
        query('SELECT * FROM expenses WHERE user_id = $1 ORDER BY spent_at DESC LIMIT 50', [userId])
      ]);
      res.json({ income: incomeRes.rows, expenses: expenseRes.rows });
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Workouts
  app.get('/api/workouts', async (req, res) => {
    try {
      const result = await query(
        'SELECT * FROM workouts ORDER BY muscle_group, workout_name'
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  // GET workout summary stats
  app.get('/api/workout-summary/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const [summaryRes, streakRes] = await Promise.all([
        query('SELECT * FROM get_workout_summary($1)', [parseInt(userId)]),
        query('SELECT get_workout_streak($1) AS streak', [parseInt(userId)])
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

  // GET chart data for a date range
  app.get('/api/workout-chart/:userId', async (req, res) => {
    try {
      const { userId }   = req.params;
      const days         = parseInt(req.query.days as string) || 7;
      const workout_id   = req.query.workout_id
        ? parseInt(req.query.workout_id as string)
        : null;


      const result = await query(
        'SELECT * FROM get_workout_chart($1, $2, $3)',
        [parseInt(userId), days, workout_id]
      );
      res.json(result.rows);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // GET all sessions for a user (for workout selector default)
  app.get('/api/workout-sessions/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const result = await query(
        `SELECT ws.*, w.workout_name, w.muscle_group, w.workout_type
        FROM workout_session ws
        JOIN workouts w ON ws.workout_id = w.workout_id
        WHERE ws.user_id = $1
        ORDER BY ws.workout_date DESC, ws.completed_at DESC`,
        [userId]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  // POST — log session using procedure
  app.post('/api/workout-sessions', async (req, res) => {
    try {
      const {
        user_id, workout_id, reps, sets,
        weight_kg, duration_minutes, workout_date, notes
      } = req.body;
      await query(
        `CALL log_workout_session($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          user_id,
          workout_id,
          reps            ?? null,
          sets            ?? null,
          weight_kg       ?? null,
          duration_minutes ?? null,
          workout_date    ?? new Date().toISOString().split('T')[0],
          notes           ?? null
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

  // GOALS 
  app.post('/api/goals', async (req, res) => {
    try {
      const { user_id, goal_title, goal_type, priority_level, end_date } = req.body;
      const result = await query(
        `INSERT INTO goals (user_id, goal_title, goal_type, priority_level, end_date)
        VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [user_id, goal_title, goal_type, priority_level, end_date || null]
      );
      res.json(result.rows[0]);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.patch('/api/goals/:goal_id/complete', async (req, res) => {
    try {
      const { goal_id } = req.params;
      const { user_id } = req.body;
      const result = await query(
        `UPDATE goals
        SET is_completed = NOT COALESCE(is_completed, false)
        WHERE goal_id = $1 AND user_id = $2
        RETURNING *`,
        [parseInt(goal_id), parseInt(user_id)]
      );
      if (result.rowCount === 0)
        return res.status(404).json({ error: 'Goal not found' });
      res.json(result.rows[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.patch('/api/goals/:goal_id/extend', async (req, res) => {
    try {
      const { goal_id } = req.params;
      const { end_date, user_id } = req.body;
      const result = await query(
        `UPDATE goals
        SET end_date = $1
        WHERE goal_id = $2 AND user_id = $3
        RETURNING *`,
        [end_date, parseInt(goal_id), parseInt(user_id)]
      );
      if (result.rowCount === 0)
        return res.status(404).json({ error: 'Goal not found' });
      res.json(result.rows[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.delete('/api/goals/:goal_id', async (req, res) => {
    try {
      const { goal_id } = req.params;
      const { user_id } = req.body;
      const result = await query(
        `DELETE FROM goals WHERE goal_id = $1 AND user_id = $2`,
        [parseInt(goal_id), parseInt(user_id)]
      );
      if (result.rowCount === 0)
        return res.status(404).json({ error: 'Goal not found' });
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // ✅ GET comes LAST — after all specific routes
  app.get('/api/goals/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const result = await query(
        `SELECT * FROM goals WHERE user_id = $1
        ORDER BY
          CASE priority_level
            WHEN 'Critical' THEN 1
            WHEN 'High'     THEN 2
            WHEN 'Medium'   THEN 3
            WHEN 'Low'      THEN 4
          END,
          end_date ASC NULLS LAST`,
        [userId]
      );
      res.json(result.rows);
    } catch (error) {
      res.status(500).json({ error: 'Database error' });
    }
  });


    // ── Admin middleware ──────────────────────────────────────
  const requireAdmin = (req: any, res: any, next: any) => {
    if (req.user?.role !== 'admin') return res.sendStatus(403);
    next();
  };

  // ── Admin Routes ──────────────────────────────────────────

  // Movies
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

  // Workouts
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

  // Classes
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

  // Medicines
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

  // Vite middleware for development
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
