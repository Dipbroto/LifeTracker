-- Trigger to track changes in movie watch status
CREATE TABLE IF NOT EXISTS watches_audit (
    audit_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL,
    watch_id INT NOT NULL,
    old_status VARCHAR(20),
    new_status VARCHAR(20),
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE OR REPLACE FUNCTION log_watch_status_change()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
        INSERT INTO watches_audit (user_id, watch_id, old_status, new_status)
        VALUES (NEW.user_id, NEW.watch_id, OLD.status, NEW.status);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_watch_status_change ON watches;

CREATE TRIGGER trg_watch_status_change
AFTER UPDATE ON watches
FOR EACH ROW
EXECUTE FUNCTION log_watch_status_change();
