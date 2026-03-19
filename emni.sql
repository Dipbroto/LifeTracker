-- 1
-- -- Remove the composite primary key
-- ALTER TABLE mood_status DROP CONSTRAINT mood_status_pkey;

-- -- Add a proper auto-increment primary key
-- ALTER TABLE mood_status ADD COLUMN mood_status_id SERIAL PRIMARY KEY;

-- 2
-- ALTER TABLE goals ADD COLUMN IF NOT EXISTS is_completed BOOLEAN DEFAULT false;