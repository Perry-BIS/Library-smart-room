/**
 * Credit Score Routes
 * Handles credit score queries and history
 */

const express = require('express');
const router = express.Router();

// Mock store for development mode so repeated requests are stable
const mockCreditScores = {};

/**
 * GET /api/credit/:studentId
 * Get student's credit score
 */
router.get('/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const db = req.app.locals.db;

    if (db) {
      try {
        const student = await db.query(
          'SELECT * FROM students WHERE student_id = $1',
          [studentId]
        );

        if (student.rows.length === 0) {
          return res.status(404).json({ error: 'Student not found' });
        }

        res.json({
          success: true,
          creditScore: student.rows[0].credit_score || 85,
          studentId,
        });
        return;
      } catch (dbError) {
        console.warn('Database query failed, using mock mode');
      }
    }

    // Mock mode - keep stable per userId in this process
    if (!mockCreditScores[studentId]) {
      mockCreditScores[studentId] = 100;
    }

    res.json({
      success: true,
      creditScore: mockCreditScores[studentId],
      studentId,
    });
  } catch (error) {
    console.error('Fetch credit score error:', error);
    res.status(500).json({ error: 'Failed to fetch credit score' });
  }
});

/**
 * GET /api/credit/:studentId/history
 * Get credit score history
 */
router.get('/:studentId/history', async (req, res) => {
  try {
    const { studentId } = req.params;
    const db = req.app.locals.db;

    if (db) {
      try {
        const student = await db.query(
          'SELECT * FROM students WHERE student_id = $1',
          [studentId]
        );

        if (student.rows.length === 0) {
          return res.status(404).json({ error: 'Student not found' });
        }

        const result = await db.query(
          `SELECT * FROM credit_history 
           WHERE student_id = $1 
           ORDER BY created_at DESC 
           LIMIT 50`,
          [student.rows[0].id]
        );

        res.json({
          success: true,
          history: result.rows,
        });
        return;
      } catch (dbError) {
        console.warn('Database query failed, using mock mode');
      }
    }

    // Mock mode
    const mockHistory = [
      { date: '2026-02-20', change: '+20', action: 'Completed reservation' },
      { date: '2026-02-19', change: '-5', action: 'Cancelled reservation' },
      { date: '2026-02-18', change: '+5', action: 'On-time check-in' },
      { date: '2026-02-17', change: '+20', action: 'Completed reservation' },
      { date: '2026-02-16', change: '-10', action: 'No-show' },
    ];

    res.json({
      success: true,
      history: mockHistory,
    });
  } catch (error) {
    console.error('Fetch credit history error:', error);
    res.status(500).json({ error: 'Failed to fetch credit history' });
  }
});

/**
 * GET /api/credit/:studentId/factors
 * Get factors affecting credit score
 */
router.get('/:studentId/factors', async (req, res) => {
  try {
    const { studentId } = req.params;
    const db = req.app.locals.db;

    if (db) {
      try {
        const student = await db.query(
          'SELECT * FROM students WHERE student_id = $1',
          [studentId]
        );

        if (student.rows.length === 0) {
          return res.status(404).json({ error: 'Student not found' });
        }

        const metrics = await db.query(
          `SELECT 
            COUNT(*) FILTER (WHERE status = 'completed') as completed_count,
            COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled_count,
            COUNT(*) FILTER (WHERE status = 'no_show') as no_show_count,
            AVG(CASE 
              WHEN checked_in_at IS NOT NULL 
              THEN EXTRACT(EPOCH FROM (checked_in_at - start_time)) / 60 
            END) as avg_checkin_minutes
           FROM reservations 
           WHERE student_id = $1`,
          [student.rows[0].id]
        );

        res.json({
          success: true,
          factors: {
            creditScore: student.rows[0].credit_score,
            completedReservations: parseInt(metrics.rows[0].completed_count),
            cancelledReservations: parseInt(metrics.rows[0].cancelled_count),
            noShows: parseInt(metrics.rows[0].no_show_count),
            avgCheckinTime: parseFloat(metrics.rows[0].avg_checkin_minutes) || 0,
          },
        });
        return;
      } catch (dbError) {
        console.warn('Database query failed, using mock mode');
      }
    }

    // Mock mode
    res.json({
      success: true,
      factors: {
        creditScore: Math.floor(Math.random() * 40) + 70,
        completedReservations: 15,
        cancelledReservations: 2,
        noShows: 0,
        avgCheckinTime: 3.5,
      },
    });
  } catch (error) {
    console.error('Fetch credit factors error:', error);
    res.status(500).json({ error: 'Failed to fetch credit factors' });
  }
});

module.exports = router;
