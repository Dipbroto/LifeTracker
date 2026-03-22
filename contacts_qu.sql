-- Trigger to validate phone number format (only numbers and valid phone characters)
CREATE OR REPLACE FUNCTION validate_phone_number()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if phone_number contains invalid characters (anything other than digits, +, -, (), or spaces)
    IF NEW.phone_number IS NOT NULL AND NEW.phone_number !~ '^[0-9\+\-\(\)\s]+$' THEN
        RAISE EXCEPTION 'Invalid phone number format. Phone number must contain only numbers and valid formatting characters (+, -, (), spaces).';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_phone_number ON emergency_contacts;

CREATE TRIGGER trg_validate_phone_number
BEFORE INSERT OR UPDATE ON emergency_contacts
FOR EACH ROW
EXECUTE FUNCTION validate_phone_number();