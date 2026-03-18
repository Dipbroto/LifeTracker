-- 1. USER
CREATE TABLE IF NOT EXISTS users (
    user_id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(50),
    last_name VARCHAR(50),
    phone_number VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. EMERGENCY_CONTACT (1:N)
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

-- 3. MOVIES (1:N)
CREATE TABLE IF NOT EXISTS movies (
    watch_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    genre VARCHAR(100),
    imdb_rating DECIMAL(3, 1),
    duration_minutes INT,
    release_year INT,
    status VARCHAR(20),
    added_date DATE DEFAULT CURRENT_DATE,
    review TEXT
);

-- 4. SLEEP (1:N)
CREATE TABLE IF NOT EXISTS sleep (
    sleep_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    quality_score INT CHECK (quality_score BETWEEN 1 AND 10),
    sleep_date DATE DEFAULT CURRENT_DATE,
    notes TEXT
);

-- 5. CLASS_ROUTINE (1:N)
CREATE TABLE IF NOT EXISTS class_routine (
    class_routine_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    course_name VARCHAR(100) NOT NULL,
    course_code VARCHAR(20),
    instructor VARCHAR(100),
    class_day VARCHAR(15),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    class_type VARCHAR(20),
    room_number VARCHAR(20),
    building_name VARCHAR(50),
    credit INT,
    duration_minutes INTERVAL GENERATED ALWAYS AS (end_time - start_time) STORED
);

-- 6. STUDY_SESSIONS (1:N)
CREATE TABLE IF NOT EXISTS study_sessions (
    session_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    subject_name VARCHAR(100) NOT NULL,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    interruptions_count INT DEFAULT 0,
    note TEXT
);

-- 7. WORKOUT (1:N)
CREATE TABLE IF NOT EXISTS workouts (
    workout_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    workout_name VARCHAR(100) NOT NULL,
    reps INT,
    sets INT,
    weight_kg DECIMAL(5, 2),
    workout_date DATE DEFAULT CURRENT_DATE,
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. MOOD_STATUS (1:N)
CREATE TABLE IF NOT EXISTS mood_status (
    mood_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    mood_date DATE DEFAULT CURRENT_DATE,
    mood_type VARCHAR(50) NOT NULL,
    intensity_level INT CHECK (intensity_level BETWEEN 1 AND 10),
    notes TEXT
);

-- 9. GOALS (1:N)
CREATE TABLE IF NOT EXISTS goals (
    goal_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    goal_title VARCHAR(255) NOT NULL,
    goal_type VARCHAR(50),
    priority_level VARCHAR(20),
    start_date DATE,
    end_date DATE,
    status VARCHAR(20) DEFAULT 'Pending'
);

-- 10. MEDICINE (1:N)
CREATE TABLE IF NOT EXISTS medicine (
    medicine_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    medicine_name VARCHAR(100) NOT NULL,
    frequency VARCHAR(100),
    start_date DATE,
    end_date DATE,
    reminder_time TIME
);

-- 11. INCOME (1:N)
CREATE TABLE IF NOT EXISTS income (
    income_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    amount DECIMAL(12, 2) NOT NULL,
    source VARCHAR(100),
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    note TEXT
);

-- 12. EXPENSE (1:N)
CREATE TABLE IF NOT EXISTS expenses (
    expense_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    category VARCHAR(50),
    amount DECIMAL(12, 2) NOT NULL,
    spent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    note TEXT
);