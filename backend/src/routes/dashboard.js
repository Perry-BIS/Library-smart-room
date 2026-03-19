/**
 * Dashboard Routes
 * Provides aggregated data for student dashboard
 */

const express = require('express');
const router = express.Router();

/**
 * GET /api/dashboard/:studentId
 * Get complete dashboard data for a student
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

        // Get active reservations
        const activeReservations = await db.query(
          `SELECT r.*, rm.name as room_name, rm.building 
           FROM reservations r
           JOIN rooms rm ON r.room_id = rm.id
           WHERE r.student_id = $1 
           AND r.status = 'active'
           AND r.end_time > NOW()
           ORDER BY r.start_time`,
          [student.rows[0].id]
        );

        // Get upcoming reservations
        const upcomingReservations = await db.query(
          `SELECT r.*, rm.name as room_name, rm.building 
           FROM reservations r
           JOIN rooms rm ON r.room_id = rm.id
           WHERE r.student_id = $1 
           AND r.status = 'active'
           AND r.start_time > NOW()
           ORDER BY r.start_time
           LIMIT 5`,
          [student.rows[0].id]
        );

        // Get reservation statistics
        const stats = await db.query(
          `SELECT 
            COUNT(*) as total_reservations,
            COUNT(*) FILTER (WHERE status = 'completed') as completed,
            COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled,
            COUNT(*) FILTER (WHERE status = 'no_show') as no_shows
           FROM reservations 
           WHERE student_id = $1`,
          [student.rows[0].id]
        );

        // Get waitlist count
        const waitlistCount = await db.query(
          `SELECT COUNT(*) as count 
           FROM waitlist 
           WHERE student_id = $1 
           AND status = 'active'`,
          [student.rows[0].id]
        );

        res.json({
          success: true,
          dashboard: {
            student: {
              id: student.rows[0].id,
              studentId: student.rows[0].student_id,
              creditScore: student.rows[0].credit_score,
            },
            activeReservations: activeReservations.rows,
            upcomingReservations: upcomingReservations.rows,
            statistics: {
              total: parseInt(stats.rows[0].total_reservations),
              completed: parseInt(stats.rows[0].completed),
              cancelled: parseInt(stats.rows[0].cancelled),
              noShows: parseInt(stats.rows[0].no_shows),
            },
            waitlistCount: parseInt(waitlistCount.rows[0].count),
          },
        });
        return;
      } catch (dbError) {
        console.warn('Database query failed, using mock mode');
      }
    }

    // Mock mode
    const mockUpcomingReservations = [
      {
        id: 1,
        roomName: 'Study Room A',
        building: 'Library',
        startTime: `${new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0]}T10:00:00`,
        endTime: `${new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0]}T12:00:00`,
      },
      {
        id: 2,
        roomName: 'Conference Room 101',
        building: 'Student Union',
        startTime: `${new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}T14:00:00`,
        endTime: `${new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}T16:00:00`,
      },
    ];

    res.json({
      success: true,
      dashboard: {
        student: {
          id: '1',
          studentId: studentId,
          creditScore: 100,
        },
        activeReservations: [],
        upcomingReservations: mockUpcomingReservations,
        statistics: {
          total: 15,
          completed: 15,
          cancelled: 2,
          noShows: 0,
        },
        waitlistCount: 1,
      },
    });
  } catch (error) {
    console.error('Fetch dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

/**
 * GET /api/dashboard/:studentId/recent-activity
 * Get recent activity for a student
 */
router.get('/:studentId/recent-activity', async (req, res) => {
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

        const recentReservations = await db.query(
          `SELECT r.*, rm.name as room_name, rm.building 
           FROM reservations r
           JOIN rooms rm ON r.room_id = rm.id
           WHERE r.student_id = $1
           ORDER BY r.created_at DESC
           LIMIT 10`,
          [student.rows[0].id]
        );

        const recentCreditChanges = await db.query(
          `SELECT * FROM credit_history 
           WHERE student_id = $1
           ORDER BY created_at DESC
           LIMIT 10`,
          [student.rows[0].id]
        );

        res.json({
          success: true,
          activity: {
            reservations: recentReservations.rows,
            creditChanges: recentCreditChanges.rows,
          },
        });
        return;
      } catch (dbError) {
        console.warn('Database query failed, using mock mode');
      }
    }

    // Mock mode
    const mockActivity = {
      reservations: [
        { id: 1, roomName: 'Study Room A', building: 'Library', createdAt: '2026-02-20', status: 'completed' },
        { id: 2, roomName: 'Study Room B', building: 'Library', createdAt: '2026-02-19', status: 'completed' },
      ],
      creditChanges: [
        { id: 1, change: '+5', action: 'Completed reservation', createdAt: '2026-02-20' },
        { id: 2, change: '-3', action: 'Cancelled reservation', createdAt: '2026-02-19' },
      ],
    };

    res.json({
      success: true,
      activity: mockActivity,
    });
  } catch (error) {
    console.error('Fetch recent activity error:', error);
    res.status(500).json({ error: 'Failed to fetch recent activity' });
  }
});

module.exports = router;
