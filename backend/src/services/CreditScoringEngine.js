/**
 * RoomTrust™ Credit Scoring Engine
 * 
 * Manages user credit scores based on reservation behavior
 * Implements the core business logic for the incentive system
 */

class CreditScoringEngine {
    constructor(dbClient, redisClient) {
        this.db = dbClient;
        this.redis = redisClient;
        
        // Credit score thresholds (Max: 100)
        this.TIERS = {
            ELITE: { min: 90, max: 100, name: 'Elite' },
            STANDARD: { min: 75, max: 89, name: 'Standard' },
            RESTRICTED: { min: 60, max: 74, name: 'Restricted' },
            SUSPENDED: { min: 0, max: 59, name: 'Suspended' }
        };

        // Credit change values
        this.ACTIONS = {
            COMPLETED_RESERVATION: 20,
            CANCELLED_RESERVATION: -3, // 15分钟内取消扣3分，15分钟前取消不扣分
            CHECKIN_ON_TIME: parseInt(process.env.CREDIT_CHECKIN_ON_TIME || 5),
            EARLY_CHECKOUT: parseInt(process.env.CREDIT_EARLY_CHECKOUT || 2),
            LATE_CHECKIN: parseInt(process.env.CREDIT_LATE_CHECKIN || -3),
            NO_SHOW: parseInt(process.env.CREDIT_NO_SHOW || -10)
        };
    }

    /**
     * Calculate user's credit tier based on score
     */
    calculateTier(creditScore) {
        if (creditScore >= this.TIERS.ELITE.min) return this.TIERS.ELITE.name;
        if (creditScore >= this.TIERS.STANDARD.min) return this.TIERS.STANDARD.name;
        if (creditScore >= this.TIERS.RESTRICTED.min) return this.TIERS.RESTRICTED.name;
        return this.TIERS.SUSPENDED.name;
    }

    /**
     * Process check-in and update credit score
     */
    async processCheckIn(userId, reservationId, checkInTime, scheduledStartTime) {
        const minutesLate = Math.floor((new Date(checkInTime) - new Date(scheduledStartTime)) / (1000 * 60));
        
        let creditChange = 0;
        let actionType = 'CHECKIN_ON_TIME';
        let description = 'Checked in on time';

        if (minutesLate <= 0) {
            // On time or early
            creditChange = this.ACTIONS.CHECKIN_ON_TIME;
        } else if (minutesLate <= 15) {
            // Late but within grace period
            creditChange = this.ACTIONS.LATE_CHECKIN;
            actionType = 'LATE_CHECKIN';
            description = `Checked in ${minutesLate} minutes late`;
        } else {
            // Too late, treated as partial no-show
            creditChange = Math.floor(this.ACTIONS.NO_SHOW / 2);
            actionType = 'VERY_LATE_CHECKIN';
            description = `Checked in ${minutesLate} minutes late (severe)`;
        }

        await this.updateCreditScore(userId, reservationId, creditChange, actionType, description);

        return {
            creditChange,
            actionType,
            minutesLate: Math.max(0, minutesLate)
        };
    }

    /**
     * Process early checkout bonus
     */
    async processEarlyCheckout(userId, reservationId, actualEndTime, scheduledEndTime) {
        const minutesEarly = Math.floor((new Date(scheduledEndTime) - new Date(actualEndTime)) / (1000 * 60));
        
        // Only reward if released at least 15 minutes early
        if (minutesEarly >= 15) {
            const creditChange = this.ACTIONS.EARLY_CHECKOUT;
            await this.updateCreditScore(
                userId, 
                reservationId, 
                creditChange, 
                'EARLY_CHECKOUT', 
                `Released room ${minutesEarly} minutes early`
            );
            return { creditChange, minutesEarly };
        }

        return { creditChange: 0, minutesEarly: 0 };
    }

    /**
     * Process no-show penalty
     */
    async processNoShow(userId, reservationId) {
        const creditChange = this.ACTIONS.NO_SHOW;
        await this.updateCreditScore(
            userId, 
            reservationId, 
            creditChange, 
            'NO_SHOW', 
            'Failed to check in within grace period'
        );

        // Increment no-show counter
        await this.db.query(
            'UPDATE users SET total_noshows = total_noshows + 1 WHERE user_id = $1',
            [userId]
        );

        return { creditChange };
    }

    /**
     * Internal cancellation rule evaluator
     */
    async _applyCancellationRule(reservation) {
        const reservationStart = new Date(reservation.start_time || reservation.startTime || reservation.start);
        const now = new Date();
        const minutesBeforeStart = (reservationStart - now) / (1000 * 60);

        let creditChange = 0;
        let actionType = 'CANCELLED_EARLY';
        let description = 'Cancelled more than 15 minutes before start; no penalty applied';

        if (minutesBeforeStart <= 15) {
            creditChange = this.ACTIONS.CANCELLED_RESERVATION;
            actionType = 'CANCELLED_LATE';
            description = 'Cancelled within 15 minutes of start; penalty applied';
        }

        if (minutesBeforeStart < 0) {
            creditChange = this.ACTIONS.CANCELLED_RESERVATION;
            actionType = 'CANCELLED_AFTER_START';
            description = 'Cancelled after reservation start time; penalty applied';
        }

        await this.updateCreditScore(
            reservation.user_id,
            reservation.reservation_id || reservation.id,
            creditChange,
            actionType,
            description
        );

        return { creditChange, actionType };
    }

    /**
     * Process completed reservation (bonus)
     */
    async processCompletedReservation(userId, reservationId) {
        const creditChange = this.ACTIONS.COMPLETED_RESERVATION;
        await this.updateCreditScore(
            userId, 
            reservationId, 
            creditChange, 
            'COMPLETED_RESERVATION', 
            'Successfully completed reservation'
        );

        return { creditChange };
    }

    /**
     * Handle reservation cancellation
     * Supports both signature:
     *   - handleCancellation(reservation)
     *   - handleCancellation(userId, reservationId)
     */
    async handleCancellation(userIdOrReservation, reservationId) {
        let reservation;

        if (typeof userIdOrReservation === 'object' && userIdOrReservation !== null) {
            reservation = userIdOrReservation;
        } else {
            const userId = userIdOrReservation;
            const id = reservationId;
            const result = await this.db.query(
                'SELECT * FROM reservations WHERE user_id = $1 AND id = $2',
                [userId, id]
            );

            if (result.rows.length === 0) {
                throw new Error('Reservation not found for cancellation');
            }

            reservation = result.rows[0];
        }

        return this._applyCancellationRule(reservation);
    }

    /**
     * Core credit score update function
     */
    async updateCreditScore(userId, reservationId, creditChange, actionType, description) {
        const client = await this.db.connect();

        try {
            await client.query('BEGIN');

            // Get current score
            const userResult = await client.query(
                'SELECT credit_score, user_tier FROM users WHERE user_id = $1',
                [userId]
            );

            if (userResult.rows.length === 0) {
                throw new Error('User not found');
            }

            const currentScore = userResult.rows[0].credit_score;
            let newScore = currentScore + creditChange;

            // Enforce limits (Max: 100, Min: 0)
            newScore = Math.max(0, Math.min(100, newScore));

            // Update user score
            await client.query(
                'UPDATE users SET credit_score = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2',
                [newScore, userId]
            );

            // Record credit history
            await client.query(
                `INSERT INTO credit_history 
                (user_id, reservation_id, action_type, credit_change, previous_score, new_score, description)
                VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [userId, reservationId, actionType, creditChange, currentScore, newScore, description]
            );

            // Update reservation record
            await client.query(
                'UPDATE reservations SET credit_change = $1, updated_at = CURRENT_TIMESTAMP WHERE reservation_id = $2',
                [creditChange, reservationId]
            );

            await client.query('COMMIT');

            // Clear user cache
            await this.redis.del(`user:${userId}`);

            // Send notification if tier changed
            const newTier = this.calculateTier(newScore);
            const oldTier = userResult.rows[0].user_tier;

            if (newTier !== oldTier) {
                await this.sendTierChangeNotification(userId, oldTier, newTier, newScore);
            }

            return {
                previousScore: currentScore,
                newScore,
                creditChange,
                newTier
            };

        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Check if user can make reservation based on tier
     */
    async canUserReserve(userId, requestedStartTime) {
        const cacheKey = `user:${userId}`;
        let user = await this.redis.get(cacheKey);

        if (!user) {
            const result = await this.db.query(
                'SELECT credit_score, user_tier, is_active, suspension_end_date FROM users WHERE user_id = $1',
                [userId]
            );

            if (result.rows.length === 0) {
                return { allowed: false, reason: 'User not found' };
            }

            user = result.rows[0];
            await this.redis.setEx(cacheKey, 3600, JSON.stringify(user));
        } else {
            user = JSON.parse(user);
        }

        // Check suspension
        if (!user.is_active) {
            if (user.suspension_end_date && new Date(user.suspension_end_date) > new Date()) {
                return { 
                    allowed: false, 
                    reason: `Account suspended until ${user.suspension_end_date}` 
                };
            }
        }

        // Check current month score restriction
        const monthlyScore = await this.getMonthlyCreditscore(userId);
        if (monthlyScore < 60) {
            return { 
                allowed: false, 
                reason: `Monthly credit score (${monthlyScore}) is below 60. You cannot make reservations this month.` 
            };
        }

        // Check tier restrictions
        if (user.user_tier === 'Restricted') {
            const hour = new Date(requestedStartTime).getHours();
            // Peak hours: 2:00 PM - 5:00 PM (14:00 - 17:00)
            if (hour >= 14 && hour < 17) {
                return { 
                    allowed: false, 
                    reason: 'Restricted tier cannot book during peak hours (2-5 PM)' 
                };
            }
        }

        if (user.user_tier === 'Suspended') {
            return { 
                allowed: false, 
                reason: 'Account suspended due to low credit score' 
            };
        }

        return { allowed: true, tier: user.user_tier, creditScore: user.credit_score };
    }

    /**
     * Get monthly credit score (current month's credit changes)
     */
    async getMonthlyCreditscore(userId) {
        const result = await this.db.query(
            `SELECT COALESCE(SUM(credit_change), 0) as monthly_score
             FROM credit_history
             WHERE user_id = $1 
             AND created_at >= DATE_TRUNC('month', CURRENT_DATE)
             AND created_at < DATE_TRUNC('month', CURRENT_DATE + INTERVAL '1 month')`,
            [userId]
        );

        return result.rows[0] ? parseInt(result.rows[0].monthly_score) : 0;
    }

    /**
     * Get user's credit history
     */
    async getCreditHistory(userId, limit = 20) {
        const result = await this.db.query(
            `SELECT ch.*, r.start_time, r.end_time, sr.room_name
             FROM credit_history ch
             LEFT JOIN reservations r ON ch.reservation_id = r.reservation_id
             LEFT JOIN study_rooms sr ON r.room_id = sr.room_id
             WHERE ch.user_id = $1
             ORDER BY ch.created_at DESC
             LIMIT $2`,
            [userId, limit]
        );

        return result.rows;
    }

    /**
     * Send notification when user tier changes
     */
    async sendTierChangeNotification(userId, oldTier, newTier, newScore) {
        const messages = {
            'Elite': '🎉 Congratulations! You\'ve reached Elite status with priority access to Finals Week bookings!',
            'Standard': '✅ You\'re back to Standard tier. Keep up the good attendance!',
            'Restricted': '⚠️ Your account is now Restricted. You cannot book during peak hours (2-5 PM).',
            'Suspended': '🚫 Your account has been suspended for 14 days due to low credit score. Complete the integrity pledge to restore access.'
        };

        await this.db.query(
            `INSERT INTO notifications (user_id, notification_type, title, message)
             VALUES ($1, 'CreditChange', $2, $3)`,
            [
                userId,
                `Tier Changed: ${newTier}`,
                messages[newTier] || `Your tier has changed from ${oldTier} to ${newTier}. Current score: ${newScore}`
            ]
        );
    }

    /**
     * Get leaderboard (top users by credit score)
     */
    async getLeaderboard(limit = 10) {
        const result = await this.db.query(
            `SELECT user_id, full_name, credit_score, user_tier, total_reservations, total_checkins
             FROM users
             WHERE is_active = true
             ORDER BY credit_score DESC, total_checkins DESC
             LIMIT $1`,
            [limit]
        );

        return result.rows;
    }
}

module.exports = CreditScoringEngine;
