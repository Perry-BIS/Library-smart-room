/**
 * Dynamic Release Manager
 * 
 * Automatically releases rooms when users fail to check in within 15 minutes
 * Runs as a background cron job checking reservations
 */

const cron = require('node-cron');

class DynamicReleaseManager {
    constructor(dbClient, redisClient, creditEngine, waitlistManager) {
        this.db = dbClient;
        this.redis = redisClient;
        this.creditEngine = creditEngine;
        this.waitlistManager = waitlistManager;
        this.gracePeriodMinutes = parseInt(process.env.CHECKIN_GRACE_PERIOD_MINUTES || 15);
    }

    /**
     * Start the cron job to check for no-shows every minute
     */
    startMonitoring() {
        console.log('🔍 Dynamic Release Manager started - checking every minute');

        // Run every minute
        cron.schedule('* * * * *', async () => {
            try {
                await this.checkForNoShows();
            } catch (error) {
                console.error('Error in dynamic release check:', error);
            }
        });
    }

    /**
     * Check all reservations that should have started but have no check-in
     */
    async checkForNoShows() {
        const now = new Date();
        const graceDeadline = new Date(now.getTime() - this.gracePeriodMinutes * 60000);

        const query = `
            SELECT r.reservation_id, r.user_id, r.room_id, r.start_time, r.end_time,
                   sr.room_name, sr.room_number, u.full_name, u.umkc_email
            FROM reservations r
            JOIN study_rooms sr ON r.room_id = sr.room_id
            JOIN users u ON r.user_id = u.user_id
            WHERE r.status = 'Confirmed'
            AND r.start_time <= $1
            AND r.check_in_time IS NULL
        `;

        const result = await this.db.query(query, [graceDeadline]);

        if (result.rows.length > 0) {
            console.log(`⏰ Found ${result.rows.length} no-show reservations to process`);

            for (const reservation of result.rows) {
                await this.processNoShow(reservation);
            }
        }
    }

    /**
     * Process a single no-show reservation
     */
    async processNoShow(reservation) {
        const { reservation_id, user_id, room_id, start_time, end_time, room_name, full_name } = reservation;

        try {
            // Update reservation status
            await this.db.query(
                `UPDATE reservations 
                 SET status = 'NoShow', updated_at = CURRENT_TIMESTAMP 
                 WHERE reservation_id = $1`,
                [reservation_id]
            );

            // Apply credit penalty
            await this.creditEngine.processNoShow(user_id, reservation_id);

            // Release the room back to availability
            await this.releaseRoom(room_id, start_time, end_time);

            // Notify waitlist
            await this.waitlistManager.notifyWaitlist(room_id, start_time, end_time);

            // Send notification to the user
            await this.sendNoShowNotification(user_id, room_name, start_time);

            console.log(`✅ Processed no-show for ${full_name} - ${room_name} at ${start_time}`);

            return { success: true };

        } catch (error) {
            console.error(`Error processing no-show for reservation ${reservation_id}:`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Manually release a room (user-initiated early checkout)
     */
    async manualRelease(reservationId, userId) {
        const result = await this.db.query(
            `SELECT r.*, sr.room_name 
             FROM reservations r
             JOIN study_rooms sr ON r.room_id = sr.room_id
             WHERE r.reservation_id = $1 AND r.user_id = $2 AND r.status = 'CheckedIn'`,
            [reservationId, userId]
        );

        if (result.rows.length === 0) {
            throw new Error('Reservation not found or already released');
        }

        const reservation = result.rows[0];
        const now = new Date();

        // Update reservation
        await this.db.query(
            `UPDATE reservations 
             SET status = 'Completed', 
                 check_out_time = $1, 
                 was_early_checkout = true,
                 updated_at = CURRENT_TIMESTAMP 
             WHERE reservation_id = $2`,
            [now, reservationId]
        );

        // Award early checkout bonus
        await this.creditEngine.processEarlyCheckout(
            userId, 
            reservationId, 
            now, 
            reservation.end_time
        );

        // Release remaining time
        await this.releaseRoom(reservation.room_id, now, reservation.end_time);

        // Notify waitlist
        await this.waitlistManager.notifyWaitlist(reservation.room_id, now, reservation.end_time);

        return {
            success: true,
            message: `Room ${reservation.room_name} released early. Thank you for your consideration!`
        };
    }

    /**
     * Mark room as available in cache
     */
    async releaseRoom(roomId, startTime, endTime) {
        const cacheKey = `room:availability:${roomId}`;
        const availabilityData = {
            roomId,
            availableFrom: startTime,
            availableUntil: endTime,
            releasedAt: new Date().toISOString(),
            status: 'Available'
        };

        // Store in Redis with expiration
        const ttlSeconds = Math.floor((new Date(endTime) - new Date()) / 1000);
        if (ttlSeconds > 0) {
            await this.redis.setEx(cacheKey, ttlSeconds, JSON.stringify(availabilityData));
        }

        console.log(`🔓 Room ${roomId} released and available until ${endTime}`);
    }

    /**
     * Send no-show notification to user
     */
    async sendNoShowNotification(userId, roomName, startTime) {
        const message = `
            You missed your reservation for ${roomName} at ${new Date(startTime).toLocaleString()}.
            
            ⚠️ Your credit score has been reduced by ${Math.abs(this.creditEngine.ACTIONS.NO_SHOW)} points.
            
            Please check in within 15 minutes next time to avoid penalties.
        `;

        await this.db.query(
            `INSERT INTO notifications (user_id, notification_type, title, message)
             VALUES ($1, 'NoShow', 'Missed Reservation', $2)`,
            [userId, message.trim()]
        );
    }

    /**
     * Get real-time room availability
     */
    async getRoomAvailability(roomId, date) {
        const startOfDay = new Date(date);
        startOfDay.setHours(0, 0, 0, 0);
        
        const endOfDay = new Date(date);
        endOfDay.setHours(23, 59, 59, 999);

        // Get all reservations for the room on the date
        const result = await this.db.query(
            `SELECT start_time, end_time, status
             FROM reservations
             WHERE room_id = $1
             AND start_time >= $2
             AND end_time <= $3
             AND status IN ('Confirmed', 'CheckedIn')
             ORDER BY start_time`,
            [roomId, startOfDay, endOfDay]
        );

        // Library hours: 7 AM - 11 PM
        const libraryOpen = new Date(date);
        libraryOpen.setHours(7, 0, 0, 0);
        
        const libraryClose = new Date(date);
        libraryClose.setHours(23, 0, 0, 0);

        // Calculate available slots
        const bookedSlots = result.rows.map(row => ({
            start: new Date(row.start_time),
            end: new Date(row.end_time)
        }));

        const availableSlots = [];
        let currentTime = libraryOpen;

        for (const slot of bookedSlots) {
            if (currentTime < slot.start) {
                availableSlots.push({
                    start: new Date(currentTime),
                    end: new Date(slot.start),
                    durationMinutes: (slot.start - currentTime) / 60000
                });
            }
            currentTime = slot.end;
        }

        // Add final slot if there's time before closing
        if (currentTime < libraryClose) {
            availableSlots.push({
                start: new Date(currentTime),
                end: new Date(libraryClose),
                durationMinutes: (libraryClose - currentTime) / 60000
            });
        }

        return {
            roomId,
            date,
            bookedSlots,
            availableSlots,
            totalAvailableMinutes: availableSlots.reduce((sum, slot) => sum + slot.durationMinutes, 0)
        };
    }
}

module.exports = DynamicReleaseManager;
