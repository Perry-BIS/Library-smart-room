/**
 * Smart Waitlist Manager
 * 
 * Manages the intelligent priority queue for room availability notifications
 * Combines credit score and wait time to determine notification order
 */

class WaitlistManager {
    constructor(dbClient, redisClient, notificationService) {
        this.db = dbClient;
        this.redis = redisClient;
        this.notificationService = notificationService;
        this.notificationCount = parseInt(process.env.WAITLIST_NOTIFICATION_COUNT || 3);
        this.responseTimeoutMinutes = parseInt(process.env.WAITLIST_RESPONSE_TIMEOUT_MINUTES || 10);
    }

    /**
     * Add user to waitlist for a specific room and time slot
     */
    async joinWaitlist(userId, roomId, requestedStartTime, requestedEndTime) {
        // Check if already in waitlist for this slot
        const existingEntry = await this.db.query(
            `SELECT waitlist_id FROM waitlist
             WHERE user_id = $1 AND room_id = $2 
             AND requested_start_time = $3 AND requested_end_time = $4
             AND status = 'Active'`,
            [userId, roomId, requestedStartTime, requestedEndTime]
        );

        if (existingEntry.rows.length > 0) {
            return { success: false, message: 'Already on waitlist for this time slot' };
        }

        // Get user's credit score
        const userResult = await this.db.query(
            'SELECT credit_score FROM users WHERE user_id = $1',
            [userId]
        );

        if (userResult.rows.length === 0) {
            throw new Error('User not found');
        }

        const creditScore = userResult.rows[0].credit_score;

        // Calculate priority score
        // Formula: (credit_score * 0.7) + (time_weight * 0.3)
        // time_weight decreases as request gets older (FIFO component)
        const priorityScore = this.calculatePriorityScore(creditScore, new Date());

        // Add to waitlist
        const result = await this.db.query(
            `INSERT INTO waitlist 
            (user_id, room_id, requested_start_time, requested_end_time, priority_score, expires_at)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING waitlist_id, priority_score`,
            [
                userId,
                roomId,
                requestedStartTime,
                requestedEndTime,
                priorityScore,
                new Date(requestedStartTime) // Expire when the time slot starts
            ]
        );

        // Get position in queue
        const position = await this.getQueuePosition(roomId, requestedStartTime, requestedEndTime, priorityScore);

        return {
            success: true,
            waitlistId: result.rows[0].waitlist_id,
            position,
            priorityScore: result.rows[0].priority_score,
            message: `You're #${position} in line. We'll notify you if a spot opens up.`
        };
    }

    /**
     * Calculate priority score based on credit score and wait time
     */
    calculatePriorityScore(creditScore, requestTime) {
        // Normalize credit score (0-120) to a 0-100 scale
        const normalizedCredit = (creditScore / 120) * 100;

        // Time weight: starts at 30 and decreases slowly over time
        // (encourages FIFO but gives credit advantage)
        const ageMinutes = (new Date() - requestTime) / 60000;
        const timeWeight = Math.min(30, ageMinutes * 0.1); // 0.1 points per minute, max 30

        // Final score: 70% credit, 30% time-based
        const priorityScore = (normalizedCredit * 0.7) + timeWeight;

        return Math.round(priorityScore * 100) / 100; // Round to 2 decimal places
    }

    /**
     * Get user's position in queue
     */
    async getQueuePosition(roomId, startTime, endTime, priorityScore) {
        const result = await this.db.query(
            `SELECT COUNT(*) as ahead
             FROM waitlist
             WHERE room_id = $1
             AND requested_start_time = $2
             AND requested_end_time = $3
             AND priority_score > $4
             AND status = 'Active'`,
            [roomId, startTime, endTime, priorityScore]
        );

        return parseInt(result.rows[0].ahead) + 1;
    }

    /**
     * Notify waitlist when room becomes available
     */
    async notifyWaitlist(roomId, availableStartTime, availableEndTime) {
        // Find matching waitlist entries
        const result = await this.db.query(
            `SELECT w.waitlist_id, w.user_id, w.priority_score, u.full_name, u.umkc_email,
                    sr.room_name, sr.room_number
             FROM waitlist w
             JOIN users u ON w.user_id = u.user_id
             JOIN study_rooms sr ON w.room_id = sr.room_id
             WHERE w.room_id = $1
             AND w.status = 'Active'
             AND w.requested_start_time <= $2
             AND w.requested_end_time >= $2
             ORDER BY w.priority_score DESC, w.created_at ASC
             LIMIT $3`,
            [roomId, availableStartTime, this.notificationCount]
        );

        if (result.rows.length === 0) {
            console.log('No waitlist entries found for this room/time slot');
            return { notified: 0 };
        }

        console.log(`📢 Notifying ${result.rows.length} users from waitlist`);

        const notifications = [];

        for (const entry of result.rows) {
            try {
                // Mark as notified
                await this.db.query(
                    `UPDATE waitlist 
                     SET status = 'Notified', notified_at = CURRENT_TIMESTAMP
                     WHERE waitlist_id = $1`,
                    [entry.waitlist_id]
                );

                // Send notification
                const message = `
                    🎉 Great news! ${entry.room_name} is now available!
                    
                    Time: ${new Date(availableStartTime).toLocaleString()} - ${new Date(availableEndTime).toLocaleString()}
                    
                    You have ${this.responseTimeoutMinutes} minutes to claim this reservation.
                    First come, first served among notified users.
                `;

                await this.db.query(
                    `INSERT INTO notifications (user_id, notification_type, title, message)
                     VALUES ($1, 'RoomAvailable', $2, $3)`,
                    [
                        entry.user_id,
                        `${entry.room_name} Available Now!`,
                        message.trim()
                    ]
                );

                // Send email notification (if service available)
                if (this.notificationService) {
                    await this.notificationService.sendEmail(
                        entry.umkc_email,
                        'UMKC SmartRoom: Room Available',
                        message.trim()
                    );
                }

                notifications.push({
                    userId: entry.user_id,
                    email: entry.umkc_email,
                    roomName: entry.room_name
                });

            } catch (error) {
                console.error(`Error notifying user ${entry.user_id}:`, error);
            }
        }

        // Set expiration timer for notified entries
        setTimeout(() => {
            this.expireNotifiedEntries(roomId, availableStartTime);
        }, this.responseTimeoutMinutes * 60 * 1000);

        return {
            notified: notifications.length,
            users: notifications
        };
    }

    /**
     * Expire notified waitlist entries that weren't claimed
     */
    async expireNotifiedEntries(roomId, startTime) {
        await this.db.query(
            `UPDATE waitlist
             SET status = 'Expired'
             WHERE room_id = $1
             AND requested_start_time = $2
             AND status = 'Notified'`,
            [roomId, startTime]
        );

        console.log(`⏰ Expired unclaimed waitlist notifications for room ${roomId}`);
    }

    /**
     * User claims a waitlist notification (converts to reservation)
     */
    async claimWaitlistSpot(waitlistId, userId) {
        const result = await this.db.query(
            `SELECT w.*, sr.room_name
             FROM waitlist w
             JOIN study_rooms sr ON w.room_id = sr.room_id
             WHERE w.waitlist_id = $1 
             AND w.user_id = $2 
             AND w.status = 'Notified'`,
            [waitlistId, userId]
        );

        if (result.rows.length === 0) {
            return { 
                success: false, 
                message: 'Waitlist entry not found, expired, or already claimed' 
            };
        }

        const waitlist = result.rows[0];

        // Mark as converted
        await this.db.query(
            `UPDATE waitlist SET status = 'Converted' WHERE waitlist_id = $1`,
            [waitlistId]
        );

        return {
            success: true,
            waitlist,
            message: `Successfully claimed ${waitlist.room_name}. Please check in within 15 minutes.`
        };
    }

    /**
     * Remove user from waitlist (user-initiated)
     */
    async leaveWaitlist(waitlistId, userId) {
        const result = await this.db.query(
            `UPDATE waitlist 
             SET status = 'Cancelled'
             WHERE waitlist_id = $1 AND user_id = $2 AND status = 'Active'
             RETURNING room_id`,
            [waitlistId, userId]
        );

        if (result.rows.length === 0) {
            return { success: false, message: 'Waitlist entry not found or already processed' };
        }

        return { success: true, message: 'Removed from waitlist' };
    }

    /**
     * Get user's active waitlist entries
     */
    async getUserWaitlist(userId) {
        const result = await this.db.query(
            `SELECT w.*, sr.room_name, sr.room_number, sr.building
             FROM waitlist w
             JOIN study_rooms sr ON w.room_id = sr.room_id
             WHERE w.user_id = $1
             AND w.status IN ('Active', 'Notified')
             ORDER BY w.requested_start_time ASC`,
            [userId]
        );

        // Calculate position for each entry
        const waitlistWithPositions = await Promise.all(
            result.rows.map(async (entry) => {
                const position = await this.getQueuePosition(
                    entry.room_id,
                    entry.requested_start_time,
                    entry.requested_end_time,
                    entry.priority_score
                );

                return { ...entry, position };
            })
        );

        return waitlistWithPositions;
    }

    /**
     * Clean up expired waitlist entries (run daily)
     */
    async cleanupExpiredEntries() {
        const result = await this.db.query(
            `UPDATE waitlist
             SET status = 'Expired'
             WHERE status IN ('Active', 'Notified')
             AND expires_at < CURRENT_TIMESTAMP
             RETURNING waitlist_id`
        );

        console.log(`🧹 Cleaned up ${result.rows.length} expired waitlist entries`);

        return { cleaned: result.rows.length };
    }
}

module.exports = WaitlistManager;
