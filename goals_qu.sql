-- Trigger to validate goal end_date is not in the past
CREATE OR REPLACE FUNCTION validate_goal_end_date()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.end_date IS NOT NULL AND NEW.end_date < CURRENT_DATE THEN
        RAISE EXCEPTION 'Goal end date cannot be in the past';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_goal_end_date ON goals;

CREATE TRIGGER trg_validate_goal_end_date
BEFORE INSERT OR UPDATE ON goals
FOR EACH ROW
EXECUTE FUNCTION validate_goal_end_date();

-- Trigger to automatically capitalize the first letter of the goal title
CREATE OR REPLACE FUNCTION capitalize_goal_title()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.goal_title IS NOT NULL THEN
        NEW.goal_title := INITCAP(NEW.goal_title);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_capitalize_goal_title ON goals;

CREATE TRIGGER trg_capitalize_goal_title
BEFORE INSERT OR UPDATE ON goals
FOR EACH ROW
EXECUTE FUNCTION capitalize_goal_title();
