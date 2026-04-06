-- 1
-- -- Remove the composite primary key
-- ALTER TABLE mood_status DROP CONSTRAINT mood_status_pkey;

-- -- Add a proper auto-increment primary key
-- ALTER TABLE mood_status ADD COLUMN mood_status_id SERIAL PRIMARY KEY;

-- 2
-- ALTER TABLE goals ADD COLUMN IF NOT EXISTS is_completed BOOLEAN DEFAULT false;

-- 3
-- Drop old constraint and add new one
-- ALTER TABLE organizes DROP CONSTRAINT organizes_pkey;
-- ALTER TABLE organizes ADD PRIMARY KEY (user_id, class_id, class_day);

-- 4
-- ALTER TABLE organizes DROP CONSTRAINT organizes_pkey;

-- -- Step 3: Add new primary key with class_day
-- ALTER TABLE organizes ADD PRIMARY KEY (user_id, class_id, class_day);

-- -- Step 4: Recreate procedure with correct conflict target
-- DROP PROCEDURE IF EXISTS upsert_class_slot(INT,INT,VARCHAR,VARCHAR,TIME,TIME,VARCHAR);

-- CREATE OR REPLACE PROCEDURE upsert_class_slot(
--   p_user_id    INT,
--   p_class_id   INT,
--   p_instructor VARCHAR,
--   p_class_day  VARCHAR,
--   p_start_time TIME,
--   p_end_time   TIME,
--   p_semester   VARCHAR
-- )
-- LANGUAGE plpgsql AS $$
-- BEGIN
--   INSERT INTO organizes
--     (user_id, class_id, instructor, class_day, start_time, end_time, semester)
--   VALUES
--     (p_user_id, p_class_id, p_instructor, p_class_day,
--      p_start_time, p_end_time, p_semester)
--   ON CONFLICT (user_id, class_id, class_day)
--   DO UPDATE SET
--     instructor = EXCLUDED.instructor,
--     start_time = EXCLUDED.start_time,
--     end_time   = EXCLUDED.end_time,
--     semester   = EXCLUDED.semester;
-- END;
-- $$;

-- -- Step 5: Verify new primary key
-- SELECT constraint_name, constraint_type
-- FROM information_schema.table_constraints
-- WHERE table_name = 'organizes'
--   AND constraint_type = 'PRIMARY KEY';

-- 555
-- ALTER TABLE organizes DROP CONSTRAINT organizes_pkey;
-- ALTER TABLE organizes ADD COLUMN id SERIAL PRIMARY KEY;


-- 6 
-- ALTER TABLE watches ADD COLUMN watched_date DATE;

-- 7
-- Drop the trigger that prevents past end dates
--DROP TRIGGER IF EXISTS TRG_VALIDATE_GOAL_END_DATE ON goals;

-- 8
-- Add completed_at column to track when goals were marked as complete
-- ALTER TABLE goals ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP;
