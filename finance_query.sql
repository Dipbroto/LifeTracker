-- Drop existing functions first
DROP FUNCTION IF EXISTS get_monthly_income(INT, INT);
DROP FUNCTION IF EXISTS get_monthly_expenses(INT, INT);
DROP FUNCTION IF EXISTS get_current_month_summary(INT);
DROP FUNCTION IF EXISTS get_expense_by_category(INT, INT, INT);

-- Drop existing triggers and trigger functions
DROP TRIGGER IF EXISTS trg_income_positive ON income;
DROP TRIGGER IF EXISTS trg_expense_positive ON expenses;
DROP FUNCTION IF EXISTS check_positive_amount();

-- ── Function 1: Monthly income for a year ──────────────────
CREATE OR REPLACE FUNCTION get_monthly_income(p_user_id INT, p_year INT)
RETURNS TABLE (month_num INT, month_name TEXT, total NUMERIC) AS $$
BEGIN
  RETURN QUERY
  SELECT
    EXTRACT(MONTH FROM i.received_at)::INT,
    TO_CHAR(i.received_at, 'Mon'),
    COALESCE(SUM(i.amount), 0)::NUMERIC
  FROM income i
  WHERE i.user_id = p_user_id
    AND EXTRACT(YEAR FROM i.received_at) = p_year
  GROUP BY EXTRACT(MONTH FROM i.received_at), TO_CHAR(i.received_at, 'Mon')
  ORDER BY EXTRACT(MONTH FROM i.received_at);
END;
$$ LANGUAGE plpgsql;

-- ── Function 2: Monthly expenses for a year ────────────────
CREATE OR REPLACE FUNCTION get_monthly_expenses(p_user_id INT, p_year INT)
RETURNS TABLE (month_num INT, month_name TEXT, total NUMERIC) AS $$
BEGIN
  RETURN QUERY
  SELECT
    EXTRACT(MONTH FROM e.spent_at)::INT,
    TO_CHAR(e.spent_at, 'Mon'),
    COALESCE(SUM(e.amount), 0)::NUMERIC
  FROM expenses e
  WHERE e.user_id = p_user_id
    AND EXTRACT(YEAR FROM e.spent_at) = p_year
  GROUP BY EXTRACT(MONTH FROM e.spent_at), TO_CHAR(e.spent_at, 'Mon')
  ORDER BY EXTRACT(MONTH FROM e.spent_at);
END;
$$ LANGUAGE plpgsql;

-- ── Function 3: Current month summary ─────────────────────
CREATE OR REPLACE FUNCTION get_current_month_summary(p_user_id INT)
RETURNS TABLE (
  total_income   NUMERIC,
  total_expenses NUMERIC,
  balance        NUMERIC,
  income_count   BIGINT,
  expense_count  BIGINT
) AS $$
DECLARE
  v_income   NUMERIC;
  v_expenses NUMERIC;
BEGIN
  SELECT COALESCE(SUM(i.amount), 0)
  INTO v_income
  FROM income i
  WHERE i.user_id = p_user_id
    AND DATE_TRUNC('month', i.received_at) = DATE_TRUNC('month', CURRENT_DATE);

  SELECT COALESCE(SUM(e.amount), 0)
  INTO v_expenses
  FROM expenses e
  WHERE e.user_id = p_user_id
    AND DATE_TRUNC('month', e.spent_at) = DATE_TRUNC('month', CURRENT_DATE);

  RETURN QUERY
  SELECT
    v_income,
    v_expenses,
    (v_income - v_expenses),
    (SELECT COUNT(*) FROM income i
     WHERE i.user_id = p_user_id
       AND DATE_TRUNC('month', i.received_at) = DATE_TRUNC('month', CURRENT_DATE)),
    (SELECT COUNT(*) FROM expenses e
     WHERE e.user_id = p_user_id
       AND DATE_TRUNC('month', e.spent_at) = DATE_TRUNC('month', CURRENT_DATE));
END;
$$ LANGUAGE plpgsql;

-- ── Function 4: Expense breakdown by category ──────────────
CREATE OR REPLACE FUNCTION get_expense_by_category(p_user_id INT, p_year INT, p_month INT)
RETURNS TABLE (cat_name VARCHAR, total NUMERIC, pct NUMERIC) AS $$
BEGIN
  RETURN QUERY
  WITH totals AS (
    SELECT
      e.category AS cat_name,
      SUM(e.amount) AS cat_total
    FROM expenses e
    WHERE e.user_id = p_user_id
      AND EXTRACT(YEAR  FROM e.spent_at) = p_year
      AND EXTRACT(MONTH FROM e.spent_at) = p_month
    GROUP BY e.category
  ),
  grand AS (
    SELECT SUM(cat_total) AS grand_total FROM totals
  )
  SELECT
    t.cat_name,
    t.cat_total::NUMERIC,
    ROUND((t.cat_total / g.grand_total * 100)::NUMERIC, 1)
  FROM totals t, grand g
  ORDER BY t.cat_total DESC;
END;
$$ LANGUAGE plpgsql;

-- ── Trigger function: block zero/negative amounts ──────────
CREATE OR REPLACE FUNCTION check_positive_amount()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.amount <= 0 THEN
    RAISE EXCEPTION 'Amount must be greater than zero';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_income_positive
  BEFORE INSERT OR UPDATE ON income
  FOR EACH ROW EXECUTE FUNCTION check_positive_amount();

CREATE OR REPLACE TRIGGER trg_expense_positive
  BEFORE INSERT OR UPDATE ON expenses
  FOR EACH ROW EXECUTE FUNCTION check_positive_amount();


DROP FUNCTION IF EXISTS get_income_by_source(INT, INT, INT);
CREATE OR REPLACE FUNCTION get_income_by_source(p_user_id INT, p_year INT, p_month INT)
RETURNS TABLE (src_name VARCHAR, total NUMERIC, pct NUMERIC) AS $$
BEGIN
  RETURN QUERY
  WITH totals AS (
    SELECT
      i.source AS src_name,
      SUM(i.amount) AS src_total
    FROM income i
    WHERE i.user_id = p_user_id
      AND EXTRACT(YEAR  FROM i.received_at) = p_year
      AND EXTRACT(MONTH FROM i.received_at) = p_month
    GROUP BY i.source
  ),
  grand AS (
    SELECT SUM(src_total) AS grand_total FROM totals
  )
  SELECT
    t.src_name,
    t.src_total::NUMERIC,
    ROUND((t.src_total / g.grand_total * 100)::NUMERIC, 1)
  FROM totals t, grand g
  ORDER BY t.src_total DESC;
END;
$$ LANGUAGE plpgsql;