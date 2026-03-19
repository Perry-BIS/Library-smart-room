/**
 * Waitlist Routes
 * Handles waitlist operations and notifications
 */

const express = require('express');
const router = express.Router();

/**
 * POST /api/waitlist
 * Join waitlist for a room/time slot
 */
router.post('/', async (req, res) => {
  try {
    const { studentId, roomId, startTime, endTime } = req.body;
    const db = req.app.locals.db;
    const waitlistManager = req.app.locals.waitlistManager;

    if (!studentId || !roomId || !startTime || !endTime) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (db && waitlistManager) {
      try {
        const student = await db.query(
          'SELECT * FROM students WHERE student_id = $1',
          [studentId]
        );

        if (student.rows.length === 0) {
          return res.status(404).json({ error: 'Student not found' });
        }

        const entry = await waitlistManager.addToWaitlist(
          student.rows[0].id,
          roomId,
          startTime,
          endTime
        );

        res.json({
          success: true,
          message: 'Added to waitlist successfully',
          waitlistEntry: entry,
        });
        return;
      } catch (dbError) {
        console.warn('Database/service not available, using mock mode');
      }
    }

    // Mock mode
    res.json({
      success: true,
      message: 'Added to waitlist successfully (Demo Mode)',
      waitlistEntry: {
        id: Math.random().toString(36).substr(2, 9),
        studentId,
        roomId,
        position: Math.floor(Math.random() * 5) + 1,
        startTime,
        endTime,
        status: 'active',
      },
    });
  } catch (error) {
    console.error('Add to waitlist error:', error);
    res.status(500).json({ error: 'Failed to add to waitlist' });
  }
});

/**
 * GET /api/waitlist/student/:studentId
 * Get student's waitlist entries
 */
router.get('/student/:studentId', async (req, res) => {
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
          `SELECT w.*, r.name as room_name, r.building 
           FROM waitlist w
           JOIN rooms r ON w.room_id = r.id
           WHERE w.student_id = $1 
           AND w.status = 'active'
           ORDER BY w.created_at DESC`,
          [student.rows[0].id]
        );

        res.json({
          success: true,
          waitlist: result.rows,
        });
        return;
      } catch (dbError) {
        console.warn('Database query failed, using mock mode');
      }
    }

    // Mock mode
    const mockWaitlist = [
      { id: 1, roomName: 'Study Room A', building: 'Library', position: 1, endTime: '2026-02-28T14:00:00', estimatedWait: '2 days' },
      { id: 2, roomName: 'Study Room B', building: 'Library', position: 3, endTime: '2026-02-27T18:00:00', estimatedWait: '1 day' },
    ];

    res.json({
      success: true,
      waitlist: mockWaitlist,
    });
  } catch (error) {
    console.error('Fetch waitlist error:', error);
    res.status(500).json({ error: 'Failed to fetch waitlist' });
  }
});

/**
 * DELETE /api/waitlist/:id
 * Remove from waitlist
 */
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const db = req.app.locals.db;

    const result = await db.query(
      `UPDATE waitlist 
       SET status = 'removed' 
       WHERE id = $1 
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Waitlist entry not found' });
    }

    res.json({
      success: true,
      message: 'Removed from waitlist successfully',
    });
  } catch (error) {
    console.error('Remove from waitlist error:', error);
    res.status(500).json({ error: 'Failed to remove from waitlist' });
  }
});

module.exports = router;
