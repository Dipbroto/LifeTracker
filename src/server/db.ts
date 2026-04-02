import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  user: process.env.PGUSER,
  host: process.env.PGHOST,
  database: process.env.PGDATABASE,
  password: process.env.PGPASSWORD,
  port: Number(process.env.DB_PORT) || 5432,
  ssl: {
    rejectUnauthorized: true,
  },
});

pool.on('connect', () => {
  console.log('🐘 PostgreSQL Pool connected');
});

export const query = (text: string, params?: any[]) => pool.query(text, params);

export const initDb = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
          user_id SERIAL PRIMARY KEY,
          username VARCHAR(50) UNIQUE NOT NULL,
          email VARCHAR(100) UNIQUE NOT NULL,
          password_hash VARCHAR(255) NOT NULL,
          first_name VARCHAR(50),
          last_name VARCHAR(50),
          phone_number VARCHAR(20),
          role VARCHAR(20) DEFAULT 'user',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS movies (
          watch_id   SERIAL PRIMARY KEY,
          title      VARCHAR(255) NOT NULL,
          genre      VARCHAR(100),
          imdb_rating DECIMAL(3,1),
          duration_minutes INT,
          release_year INT
      );
      CREATE TABLE IF NOT EXISTS watches (
          user_id INT REFERENCES users(user_id)  ON DELETE CASCADE,
          watch_id INT REFERENCES movies(watch_id) ON DELETE CASCADE,
          status VARCHAR(20),
          added_date DATE DEFAULT CURRENT_DATE,
          PRIMARY KEY (user_id, watch_id)
      ); 
      CREATE TABLE IF NOT EXISTS class_routine (
          class_id SERIAL PRIMARY KEY,
          course_name VARCHAR(100) NOT NULL,
          course_code VARCHAR(20) UNIQUE NOT NULL,
          credit INT CHECK (credit > 0),
          class_type VARCHAR(20) CHECK (class_type IN ('Lecture', 'Lab', 'Tutorial')),
          room_number VARCHAR(20),
          building_name VARCHAR(50)
      );
      CREATE TABLE IF NOT EXISTS organizes (
          user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
          class_id INT REFERENCES class_routine(class_id) ON DELETE CASCADE,
          instructor VARCHAR(100),
          class_day VARCHAR(15),
          start_time TIME NOT NULL,
          end_time TIME NOT NULL,
          duration INTERVAL GENERATED ALWAYS AS (end_time - start_time) STORED,
          semester VARCHAR(20),
          PRIMARY KEY (user_id, class_id)
      );
      CREATE TABLE IF NOT EXISTS moods (
          mood_id SERIAL PRIMARY KEY,
          mood_type VARCHAR(50) UNIQUE NOT NULL,
          description TEXT
      );
      
      CREATE TABLE IF NOT EXISTS mood_status (
          user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
          mood_id INT REFERENCES moods(mood_id) ON DELETE CASCADE,
          mood_date DATE DEFAULT CURRENT_DATE,
          intensity_level INT CHECK (intensity_level BETWEEN 1 AND 10),
          notes TEXT,
          logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (user_id, mood_id, mood_date)
      );
      CREATE TABLE IF NOT EXISTS sleep (
          sleep_id SERIAL PRIMARY KEY,
          user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
          start_time TIMESTAMP NOT NULL,
          end_time TIMESTAMP NOT NULL,
          quality_score INT CHECK (quality_score BETWEEN 1 AND 10),
          sleep_date DATE DEFAULT CURRENT_DATE,
          notes TEXT
      );
      
      CREATE TABLE IF NOT EXISTS emergency_contacts (
          contact_id SERIAL PRIMARY KEY,
          user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
          full_name VARCHAR(100) NOT NULL,
          relationship VARCHAR(50),
          phone_number VARCHAR(20),
          blood_type VARCHAR(5),
          email VARCHAR(100),
          address TEXT
      );
      
      CREATE TABLE IF NOT EXISTS goals (
          goal_id SERIAL PRIMARY KEY,
          user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
          goal_title VARCHAR(255) NOT NULL,
          goal_type VARCHAR(50),
          priority_level VARCHAR(20),
          end_date DATE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS income (
          income_id SERIAL PRIMARY KEY,
          user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
          amount DECIMAL(10, 2) NOT NULL,
          source VARCHAR(100),
          note TEXT,
          received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS expenses (
          expense_id SERIAL PRIMARY KEY,
          user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
          amount DECIMAL(10, 2) NOT NULL,
          category VARCHAR(50),
          note TEXT,
          spent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS workouts (
          workout_id SERIAL PRIMARY KEY,
          workout_name VARCHAR(100) UNIQUE NOT NULL,
          muscle_group VARCHAR(50),
          equipment VARCHAR(50),
          workout_type VARCHAR(30) CHECK (workout_type IN ('Strength','Cardio','Flexibility','Balance'))
      );
      
      CREATE TABLE IF NOT EXISTS workout_session (
          user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
          workout_id INT REFERENCES workouts(workout_id) ON DELETE CASCADE,
          reps INT,
          sets INT,
          weight_kg DECIMAL(5,2),
          duration_minutes INT,
          workout_date DATE DEFAULT CURRENT_DATE,
          completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          notes TEXT,
          PRIMARY KEY (user_id, workout_id, workout_date)
      );
      CREATE TABLE IF NOT EXISTS medicine (
          medicine_id SERIAL PRIMARY KEY,
          medicine_name VARCHAR(100) UNIQUE NOT NULL,
          medicine_type VARCHAR(50) CHECK (medicine_type IN ('Tablet','Capsule','Syrup','Injection','Inhaler','Drops')),
          description TEXT
      );
      CREATE TABLE IF NOT EXISTS takes (
          user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
          medicine_id INT REFERENCES medicine(medicine_id) ON DELETE CASCADE,
          frequency VARCHAR(50),
          dosage VARCHAR(50),
          start_date DATE,
          end_date DATE,
          reminder_time TIME,
          prescribed_by VARCHAR(100),
          PRIMARY KEY (user_id, medicine_id, start_date)
      );
    `);

    const userCount = await client.query('SELECT COUNT(*) FROM users');
    if (parseInt(userCount.rows[0].count) === 0) {
      const bcrypt = require('bcrypt');
      const hashedPassword = await bcrypt.hash((process.env.SEED_ADMIN_PASSWORD || ''), 10);
      await client.query(`
        INSERT INTO users (username, email, password_hash, first_name, last_name, role) VALUES 
        ('admin', 'admin@example.com', $1, 'System', 'Admin', 'admin')
      `, [hashedPassword]);
    }
    
    // Insert some default moods if empty
    const moodCount = await client.query('SELECT COUNT(*) FROM moods');
    if (parseInt(moodCount.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO moods (mood_type, description) VALUES 
        ('Happy', 'Feeling joyful and positive'),
        ('Sad', 'Feeling down or unhappy'),
        ('Anxious', 'Feeling worried or nervous'),
        ('Calm', 'Feeling peaceful and relaxed'),
        ('Angry', 'Feeling frustrated or mad'),
        ('Tired', 'Feeling exhausted or sleepy'),
        ('Energetic', 'Feeling full of energy and active')
      `);
    }

    // Insert some default workouts if empty
    const workoutCount = await client.query('SELECT COUNT(*) FROM workouts');
    if (parseInt(workoutCount.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO workouts (workout_name, muscle_group, equipment, workout_type) VALUES 
        ('Pushups', 'Chest', 'Bodyweight', 'Strength'),
        ('Squats', 'Legs', 'Bodyweight', 'Strength'),
        ('Running', 'Full Body', 'None', 'Cardio'),
        ('Yoga', 'Full Body', 'Mat', 'Flexibility'),
        ('Plank', 'Core', 'Bodyweight', 'Strength')
      `);
    }

    // Insert some default movies if empty
    const movieCount = await client.query('SELECT COUNT(*) FROM movies');
    if (parseInt(movieCount.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO movies (title, genre, imdb_rating, duration_minutes, release_year) VALUES 
        ('Inception', 'Sci-Fi', 8.8, 148, 2010),
        ('The Dark Knight', 'Action', 9.0, 152, 2008),
        ('Interstellar', 'Sci-Fi', 8.6, 169, 2014),
        ('The Matrix', 'Sci-Fi', 8.7, 136, 1999),
        ('Pulp Fiction', 'Crime', 8.9, 154, 1994),
        ('The Shawshank Redemption', 'Drama', 9.3, 142, 1994),
        ('The Godfather', 'Crime', 9.2, 175, 1972),
        ('Forrest Gump', 'Drama', 8.8, 142, 1994),
        ('Fight Club', 'Drama', 8.8, 139, 1999),
        ('Goodfellas', 'Crime', 8.7, 146, 1990)
      `);
    }

    // Insert some default classes if empty
    const classCount = await client.query('SELECT COUNT(*) FROM class_routine');
    if (parseInt(classCount.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO class_routine (course_name, course_code, credit, class_type, room_number, building_name) VALUES 
        ('Introduction to Computer Science', 'CS101', 3, 'Lecture', '101', 'Science Building'),
        ('Data Structures and Algorithms', 'CS201', 4, 'Lecture', '202', 'Science Building'),
        ('Database Management Systems', 'CS301', 3, 'Lecture', '303', 'Science Building'),
        ('Software Engineering', 'CS401', 3, 'Lecture', '404', 'Science Building'),
        ('Physics I', 'PHY101', 4, 'Lecture', '101', 'Physics Building'),
        ('Physics I Lab', 'PHY101L', 1, 'Lab', '102', 'Physics Building'),
        ('Calculus I', 'MATH101', 3, 'Lecture', '101', 'Math Building'),
        ('Calculus II', 'MATH102', 3, 'Lecture', '102', 'Math Building'),
        ('English Composition', 'ENG101', 3, 'Lecture', '101', 'Arts Building'),
        ('Introduction to Psychology', 'PSY101', 3, 'Lecture', '101', 'Social Sciences Building')
      `);
    }

    // Insert some default medicines if empty
    const medicineCount = await client.query('SELECT COUNT(*) FROM medicine');
    if (parseInt(medicineCount.rows[0].count) === 0) {
      await client.query(`
        INSERT INTO medicine (medicine_name, medicine_type, description) VALUES 
        ('Paracetamol', 'Tablet', 'Pain reliever and a fever reducer'),
        ('Amoxicillin', 'Capsule', 'Antibiotic used to treat a number of bacterial infections'),
        ('Ibuprofen', 'Tablet', 'Nonsteroidal anti-inflammatory drug used for treating pain, fever, and inflammation'),
        ('Cough Syrup', 'Syrup', 'Used to treat coughs and related conditions'),
        ('Insulin', 'Injection', 'Hormone used to treat diabetes'),
        ('Albuterol', 'Inhaler', 'Bronchodilator used to treat asthma and COPD'),
        ('Eye Drops', 'Drops', 'Saline-containing drops used as a vehicle to administer medication in the eye'),
        ('Vitamin C', 'Tablet', 'Vitamin supplement'),
        ('Omeprazole', 'Capsule', 'Used to treat certain stomach and esophagus problems'),
        ('Loratadine', 'Tablet', 'Antihistamine that treats symptoms such as itching, runny nose, watery eyes, and sneezing')
      `);
    }

    await client.query('COMMIT');
    console.log('Database initialized successfully');
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('Error initializing database', e);
  } finally {
    client.release();
  }
};
