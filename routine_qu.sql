DROP TRIGGER   IF EXISTS trg_validate_semester ON organizes;
DROP TRIGGER   IF EXISTS trg_validate_time     ON organizes;
DROP FUNCTION  IF EXISTS validate_semester_format();
DROP FUNCTION  IF EXISTS validate_class_time();
DROP FUNCTION  IF EXISTS get_routine(INT, VARCHAR);
DROP FUNCTION  IF EXISTS get_user_semesters(INT);
DROP PROCEDURE IF EXISTS upsert_class_slot(INT,INT,VARCHAR,VARCHAR,TIME,TIME,VARCHAR);
DROP PROCEDURE IF EXISTS delete_class_slot(INT);
DROP PROCEDURE IF EXISTS delete_class_slot(INT,INT,VARCHAR,VARCHAR);

-- ── Fix schema: drop old PK, add id column, new PK ─────────
ALTER TABLE organizes DROP CONSTRAINT IF EXISTS organizes_pkey;
ALTER TABLE organizes ADD COLUMN IF NOT EXISTS id SERIAL;
ALTER TABLE organizes ADD PRIMARY KEY (id);

-- ── Trigger 1: Enforce semester format (number-number) ─────
CREATE OR REPLACE FUNCTION validate_semester_format()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.semester IS NOT NULL AND
     NEW.semester !~ '^\d+-\d+$' THEN
    RAISE EXCEPTION
      'Semester must be in format number-number (e.g. 1-1, 2-2). Got: %',
      NEW.semester;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_semester
  BEFORE INSERT OR UPDATE ON organizes
  FOR EACH ROW EXECUTE FUNCTION validate_semester_format();

-- ── Trigger 2: Enforce end_time > start_time ───────────────
CREATE OR REPLACE FUNCTION validate_class_time()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.end_time <= NEW.start_time THEN
    RAISE EXCEPTION
      'End time (%) must be after start time (%)',
      NEW.end_time, NEW.start_time;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_time
  BEFORE INSERT OR UPDATE ON organizes
  FOR EACH ROW EXECUTE FUNCTION validate_class_time();

-- ── Function 1: Get full routine for a user + semester ─────
CREATE OR REPLACE FUNCTION get_routine(
  p_user_id  INT,
  p_semester VARCHAR
)
RETURNS TABLE (
  id            INT,
  class_id      INT,
  course_name   VARCHAR,
  course_code   VARCHAR,
  credit        INT,
  class_type    VARCHAR,
  room_number   VARCHAR,
  building_name VARCHAR,
  instructor    VARCHAR,
  class_day     VARCHAR,
  start_time    TIME,
  end_time      TIME,
  duration      INTERVAL,
  semester      VARCHAR
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    o.id,
    cr.class_id,
    cr.course_name,
    cr.course_code,
    cr.credit,
    cr.class_type,
    cr.room_number,
    cr.building_name,
    o.instructor,
    o.class_day,
    o.start_time,
    o.end_time,
    o.duration,
    o.semester
  FROM organizes o
  JOIN class_routine cr ON o.class_id = cr.class_id
  WHERE o.user_id  = p_user_id
    AND o.semester = p_semester
  ORDER BY
    CASE o.class_day
      WHEN 'Sunday'    THEN 1
      WHEN 'Monday'    THEN 2
      WHEN 'Tuesday'   THEN 3
      WHEN 'Wednesday' THEN 4
      WHEN 'Thursday'  THEN 5
      WHEN 'Friday'    THEN 6
      WHEN 'Saturday'  THEN 7
    END,
    o.start_time;
END;
$$ LANGUAGE plpgsql;

-- ── Function 2: Get all semesters for a user ───────────────
CREATE OR REPLACE FUNCTION get_user_semesters(p_user_id INT)
RETURNS TABLE (semester VARCHAR) AS $$
BEGIN
  RETURN QUERY
  SELECT DISTINCT o.semester
  FROM organizes o
  WHERE o.user_id = p_user_id
    AND o.semester IS NOT NULL
  ORDER BY o.semester;
END;
$$ LANGUAGE plpgsql;

-- ── Procedure 1: Insert a class slot (plain insert) ────────
-- No upsert — allows same course multiple times on same day
CREATE OR REPLACE PROCEDURE upsert_class_slot(
  p_user_id    INT,
  p_class_id   INT,
  p_instructor VARCHAR,
  p_class_day  VARCHAR,
  p_start_time TIME,
  p_end_time   TIME,
  p_semester   VARCHAR
)
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO organizes
    (user_id, class_id, instructor, class_day, start_time, end_time, semester)
  VALUES
    (p_user_id, p_class_id, p_instructor, p_class_day,
     p_start_time, p_end_time, p_semester);
END;
$$;

-- ── Procedure 2: Delete a class slot by id ─────────────────
CREATE OR REPLACE PROCEDURE delete_class_slot(
  p_id INT
)
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM organizes WHERE id = p_id;
END;
$$;