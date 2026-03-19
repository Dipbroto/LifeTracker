-- Get sleep logs for a user within a date range
CREATE OR REPLACE FUNCTION get_sleep_logs(p_user_id INT, p_days INT)
RETURNS TABLE (
  sleep_id INT, user_id INT, start_time TIMESTAMP, end_time TIMESTAMP,
  quality_score INT, sleep_date DATE, notes TEXT,
  duration_hours NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.sleep_id, s.user_id, s.start_time, s.end_time,
    s.quality_score, s.sleep_date, s.notes,
    ROUND(EXTRACT(EPOCH FROM (s.end_time - s.start_time)) / 3600.0, 2) AS duration_hours
  FROM sleep s
  WHERE s.user_id = p_user_id
    AND s.sleep_date >= CURRENT_DATE - (p_days || ' days')::INTERVAL
  ORDER BY s.sleep_date DESC, s.start_time DESC;
END;
$$ LANGUAGE plpgsql;

-- Get sleep summary stats for a date range
CREATE OR REPLACE FUNCTION get_sleep_summary(p_user_id INT, p_days INT)
RETURNS TABLE (
  avg_duration NUMERIC,
  avg_quality  NUMERIC,
  total_logs   BIGINT,
  best_night   NUMERIC,
  worst_night  NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ROUND(AVG(EXTRACT(EPOCH FROM (s.end_time - s.start_time)) / 3600.0)::NUMERIC, 2),
    ROUND(AVG(s.quality_score)::NUMERIC, 1),
    COUNT(*),
    ROUND(MAX(EXTRACT(EPOCH FROM (s.end_time - s.start_time)) / 3600.0)::NUMERIC, 2),
    ROUND(MIN(EXTRACT(EPOCH FROM (s.end_time - s.start_time)) / 3600.0)::NUMERIC, 2)
  FROM sleep s
  WHERE s.user_id = p_user_id
    AND s.sleep_date >= CURRENT_DATE - (p_days || ' days')::INTERVAL;
END;
$$ LANGUAGE plpgsql;