-- UMKC SmartRoom Database Schema
-- PostgreSQL 14+

-- Extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- User Table
CREATE TABLE users (
    user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    umkc_email VARCHAR(255) UNIQUE NOT NULL,
    student_id VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    credit_score INTEGER DEFAULT 100 CHECK (credit_score >= 0 AND credit_score <= 100),
    user_tier VARCHAR(20) DEFAULT 'Standard' CHECK (user_tier IN ('Elite', 'Standard', 'Restricted', 'Suspended')),
    is_active BOOLEAN DEFAULT TRUE,
    suspension_end_date TIMESTAMP,
    total_reservations INTEGER DEFAULT 0,
    total_checkins INTEGER DEFAULT 0,
    total_noshows INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Study Rooms Table
CREATE TABLE study_rooms (
    room_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_number VARCHAR(50) UNIQUE NOT NULL,
    room_name VARCHAR(255) NOT NULL,
    building VARCHAR(100) DEFAULT 'Miller Nichols Library',
    floor_number INTEGER,
    capacity INTEGER NOT NULL,
    has_whiteboard BOOLEAN DEFAULT TRUE,
    has_monitor BOOLEAN DEFAULT FALSE,
    qr_code_secret VARCHAR(500) UNIQUE NOT NULL, -- Encrypted dynamic QR secret
    gps_latitude DECIMAL(10, 8) NOT NULL,
    gps_longitude DECIMAL(11, 8) NOT NULL,
    geofence_radius INTEGER DEFAULT 50, -- meters
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Reservations Table
CREATE TABLE reservations (
    reservation_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    room_id UUID NOT NULL REFERENCES study_rooms(room_id) ON DELETE CASCADE,
    libcal_booking_id VARCHAR(255), -- External LibCal system ID
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    status VARCHAR(20) DEFAULT 'Confirmed' CHECK (status IN ('Confirmed', 'CheckedIn', 'Completed', 'NoShow', 'Cancelled', 'Released')),
    check_in_time TIMESTAMP,
    check_out_time TIMESTAMP,
    was_early_checkout BOOLEAN DEFAULT FALSE,
    was_late_checkin BOOLEAN DEFAULT FALSE,
    minutes_late INTEGER DEFAULT 0,
    credit_change INTEGER DEFAULT 0, -- Points gained/lost from this reservation
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Waitlist Table
CREATE TABLE waitlist (
    waitlist_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    room_id UUID NOT NULL REFERENCES study_rooms(room_id) ON DELETE CASCADE,
    requested_start_time TIMESTAMP NOT NULL,
    requested_end_time TIMESTAMP NOT NULL,
    priority_score DECIMAL(5, 2) NOT NULL, -- Calculated: (credit_score * 0.7) + (time_weight * 0.3)
    status VARCHAR(20) DEFAULT 'Active' CHECK (status IN ('Active', 'Notified', 'Converted', 'Expired', 'Cancelled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notified_at TIMESTAMP,
    expires_at TIMESTAMP
);

-- Credit History Table (Audit Trail)
CREATE TABLE credit_history (
    history_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    reservation_id UUID REFERENCES reservations(reservation_id) ON DELETE SET NULL,
    action_type VARCHAR(50) NOT NULL, -- 'CheckIn', 'EarlyCheckout', 'NoShow', 'LateCheckin', 'ManualAdjustment'
    credit_change INTEGER NOT NULL,
    previous_score INTEGER NOT NULL,
    new_score INTEGER NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- System Notifications Table
CREATE TABLE notifications (
    notification_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    notification_type VARCHAR(50) NOT NULL, -- 'RoomAvailable', 'CreditChange', 'Suspension', 'Reminder'
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    related_reservation_id UUID REFERENCES reservations(reservation_id),
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for Performance
CREATE INDEX idx_users_email ON users(umkc_email);
CREATE INDEX idx_users_credit ON users(credit_score DESC);
CREATE INDEX idx_reservations_user ON reservations(user_id);
CREATE INDEX idx_reservations_room_time ON reservations(room_id, start_time, end_time);
CREATE INDEX idx_reservations_status ON reservations(status);
CREATE INDEX idx_waitlist_priority ON waitlist(room_id, priority_score DESC);
CREATE INDEX idx_waitlist_status ON waitlist(status);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read);

-- Trigger to update user tier based on credit score
CREATE OR REPLACE FUNCTION update_user_tier()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.credit_score >= 100 THEN
        NEW.user_tier := 'Elite';
    ELSIF NEW.credit_score >= 80 THEN
        NEW.user_tier := 'Standard';
    ELSIF NEW.credit_score >= 50 THEN
        NEW.user_tier := 'Restricted';
    ELSE
        NEW.user_tier := 'Suspended';
        NEW.is_active := FALSE;
        NEW.suspension_end_date := CURRENT_TIMESTAMP + INTERVAL '14 days';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_user_tier
BEFORE UPDATE OF credit_score ON users
FOR EACH ROW
EXECUTE FUNCTION update_user_tier();

-- Trigger to auto-update timestamps
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_users_timestamp
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION update_timestamp();

CREATE TRIGGER trigger_reservations_timestamp
BEFORE UPDATE ON reservations
FOR EACH ROW
EXECUTE FUNCTION update_timestamp();
