DROP TRIGGER  IF EXISTS trg_workout_no_future ON workout_session;
DROP TRIGGER  IF EXISTS trg_workout_positive  ON workout_session;
DROP FUNCTION IF EXISTS check_workout_date();
DROP FUNCTION IF EXISTS check_workout_values();
DROP FUNCTION IF EXISTS get_workout_streak(INT);
DROP FUNCTION IF EXISTS get_workout_chart(INT, INT);
DROP FUNCTION IF EXISTS get_workout_chart(INT, INT, INT);
DROP FUNCTION IF EXISTS get_workout_summary(INT);
DROP PROCEDURE IF EXISTS log_workout_session(INT,INT,INT,INT,DECIMAL,INT,DATE,TEXT);

-- ── Trigger 1: Block future workout dates ──────────────────
CREATE OR REPLACE FUNCTION check_workout_date()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.workout_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'Workout date cannot be in the future';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_workout_no_future
  BEFORE INSERT OR UPDATE ON workout_session
  FOR EACH ROW EXECUTE FUNCTION check_workout_date();

-- ── Trigger 2: Block zero/negative values ──────────────────
CREATE OR REPLACE FUNCTION check_workout_values()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.reps IS NOT NULL AND NEW.reps <= 0 THEN
    RAISE EXCEPTION 'Reps must be greater than zero';
  END IF;
  IF NEW.sets IS NOT NULL AND NEW.sets <= 0 THEN
    RAISE EXCEPTION 'Sets must be greater than zero';
  END IF;
  IF NEW.weight_kg IS NOT NULL AND NEW.weight_kg <= 0 THEN
    RAISE EXCEPTION 'Weight must be greater than zero';
  END IF;
  IF NEW.duration_minutes IS NOT NULL AND NEW.duration_minutes <= 0 THEN
    RAISE EXCEPTION 'Duration must be greater than zero';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_workout_positive
  BEFORE INSERT OR UPDATE ON workout_session
  FOR EACH ROW EXECUTE FUNCTION check_workout_values();

-- ── Function 1: Gym streak ─────────────────────────────────
CREATE OR REPLACE FUNCTION get_workout_streak(p_user_id INT)
RETURNS INT AS $$
DECLARE
  v_streak     INT  := 0;
  v_check_date DATE := CURRENT_DATE;
  v_exists     BOOL;
BEGIN
  LOOP
    SELECT EXISTS (
      SELECT 1 FROM workout_session
      WHERE user_id    = p_user_id
        AND workout_date = v_check_date
    ) INTO v_exists;
    EXIT WHEN NOT v_exists;
    v_streak     := v_streak + 1;
    v_check_date := v_check_date - INTERVAL '1 day';
  END LOOP;
  RETURN v_streak;
END;
$$ LANGUAGE plpgsql;

-- ── Function 2: Chart data — supports optional workout filter
-- p_workout_id = NULL means all workouts
CREATE OR REPLACE FUNCTION get_workout_chart(
  p_user_id    INT,
  p_days       INT,
  p_workout_id INT DEFAULT NULL
)
RETURNS TABLE (
  chart_date     DATE,
  total_duration INT,
  avg_weight     NUMERIC,
  total_sets     INT,
  total_reps     INT,
  session_count  INT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    d.day::DATE,
    COALESCE(SUM(ws.duration_minutes), 0)::INT,
    COALESCE(ROUND(AVG(ws.weight_kg)::NUMERIC, 1), 0),
    COALESCE(SUM(ws.sets), 0)::INT,
    COALESCE(SUM(ws.reps), 0)::INT,
    COUNT(ws.workout_date)::INT
  FROM
    generate_series(
      CURRENT_DATE - ((p_days - 1) || ' days')::INTERVAL,
      CURRENT_DATE,
      '1 day'::INTERVAL
    ) AS d(day)
  LEFT JOIN workout_session ws
    ON  ws.workout_date = d.day::DATE
    AND ws.user_id      = p_user_id
    AND (p_workout_id IS NULL OR ws.workout_id = p_workout_id)
  GROUP BY d.day
  ORDER BY d.day ASC;
END;
$$ LANGUAGE plpgsql;

-- ── Function 3: Summary stats ──────────────────────────────
CREATE OR REPLACE FUNCTION get_workout_summary(p_user_id INT)
RETURNS TABLE (
  total_sessions BIGINT,
  total_duration BIGINT,
  avg_duration   NUMERIC,
  top_muscle     VARCHAR,
  max_weight     NUMERIC,
  best_lift_exercise VARCHAR, 
  workouts_30d   BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*)::BIGINT,
    COALESCE(SUM(ws.duration_minutes), 0)::BIGINT,
    COALESCE(ROUND(AVG(ws.duration_minutes)::NUMERIC, 1), 0),
    (
      SELECT w2.muscle_group
      FROM workout_session ws2
      JOIN workouts w2 ON ws2.workout_id = w2.workout_id
      WHERE ws2.user_id = p_user_id
      GROUP BY w2.muscle_group
      ORDER BY COUNT(*) DESC
      LIMIT 1
    ),
    COALESCE(MAX(ws.weight_kg)::NUMERIC, 0),
    (
      SELECT w3.workout_name
      FROM workout_session ws3
      JOIN workouts w3 ON ws3.workout_id = w3.workout_id
      WHERE ws3.user_id  = p_user_id
        AND ws3.weight_kg = (
          SELECT MAX(weight_kg) FROM workout_session
          WHERE user_id = p_user_id
        )
      LIMIT 1
    ),
    (
      SELECT COUNT(*) FROM workout_session ws4
      WHERE ws4.user_id    = p_user_id
        AND ws4.workout_date >= CURRENT_DATE - INTERVAL '30 days'
    )::BIGINT
  FROM workout_session ws
  JOIN workouts w ON ws.workout_id = w.workout_id
  WHERE ws.user_id = p_user_id;
END;
$$ LANGUAGE plpgsql;

-- ── Procedure: Upsert a workout session ────────────────────
CREATE OR REPLACE PROCEDURE log_workout_session(
  p_user_id          INT,
  p_workout_id       INT,
  p_reps             INT,
  p_sets             INT,
  p_weight_kg        DECIMAL,
  p_duration_minutes INT,
  p_workout_date     DATE,
  p_notes            TEXT
)
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO workout_session
    (user_id, workout_id, reps, sets, weight_kg, duration_minutes, workout_date, notes)
  VALUES
    (p_user_id, p_workout_id, p_reps, p_sets,
     p_weight_kg, p_duration_minutes, p_workout_date, p_notes)
  ON CONFLICT (user_id, workout_id, workout_date)
  DO UPDATE SET
    reps             = EXCLUDED.reps,
    sets             = EXCLUDED.sets,
    weight_kg        = EXCLUDED.weight_kg,
    duration_minutes = EXCLUDED.duration_minutes,
    notes            = EXCLUDED.notes,
    completed_at     = CURRENT_TIMESTAMP;
END;
$$;