-- Remove the composite primary key
--ALTER TABLE mood_status DROP CONSTRAINT mood_status_pkey;

-- Add a proper auto-increment primary key
ALTER TABLE watches ADD COLUMN watch_status_id SERIAL PRIMARY KEY;