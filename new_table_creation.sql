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

CREATE TABLE IF NOT EXISTS movies (
    watch_id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    genre VARCHAR(100),
    imdb_rating DECIMAL(3, 1),
    duration_minutes INT,
    release_year INT
);

CREATE TABLE IF NOT EXISTS watches (
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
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
    workout_type VARCHAR(30) CHECK (workout_type IN ('Strength', 'Cardio', 'Flexibility', 'Balance'))
);

CREATE TABLE IF NOT EXISTS workout_session (
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    workout_id INT REFERENCES workouts(workout_id) ON DELETE CASCADE,
    reps INT,
    sets INT,
    weight_kg DECIMAL(5, 2),
    duration_minutes INT,
    workout_date DATE DEFAULT CURRENT_DATE,
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    PRIMARY KEY (user_id, workout_id, workout_date)
);

CREATE TABLE IF NOT EXISTS medicine (
    medicine_id SERIAL PRIMARY KEY,
    medicine_name VARCHAR(100) UNIQUE NOT NULL,
    medicine_type VARCHAR(50) CHECK (medicine_type IN ('Tablet', 'Capsule', 'Syrup', 'Injection', 'Inhaler', 'Drops')),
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