/**
 * Reservation Routes
 * Handles room reservations, cancellations, and check-ins
 */

const express = require('express');
const router = express.Router();

// Mock room data for lookups
const mockRooms = [
  { id: 1, name: 'Study Room A', building: 'Library' },
  { id: 2, name: 'Study Room B', building: 'Library' },
  { id: 3, name: 'Conference Room 101', building: 'Student Center' },
  { id: 4, name: 'Discussion Room One', building: 'Library' },
  { id: 5, name: 'Discussion Room Two', building: 'Library' },
];

// Mock reservations storage
let mockReservations = [];
let reservationIdCounter = 1;

/**
 * POST /api/reservations
 * Create a new reservation
 */
router.post('/', async (req, res) => {
  try {
    const { studentId, roomId, startTime, endTime } = req.body;
    const db = req.app.locals.db;
    const creditEngine = req.app.locals.creditEngine;

    // Validate input
    if (!studentId || !roomId || !startTime || !endTime) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // If database is available, use it
    if (db) {
      try {
        // Get student
        const student = await db.query('SELECT * FROM students WHERE student_id = $1', [studentId]);
        if (student.rows.length === 0) {
          return res.status(404).json({ error: 'Student not found' });
        }

        // Check if user can make reservation (including monthly score check)
        if (creditEngine) {
          const canReserve = await creditEngine.canUserReserve(student.rows[0].user_id, startTime);
          if (!canReserve.allowed) {
            return res.status(403).json({ error: canReserve.reason });
          }
        }

        // Check if room is available
        const availability = await db.query(
          `SELECT * FROM reservations 
           WHERE room_id = $1 
           AND status = 'active'
           AND ($2, $3) OVERLAPS (start_time, end_time)`,
          [roomId, startTime, endTime]
        );

        if (availability.rows.length > 0) {
          return res.status(409).json({ error: 'Room not available for selected time' });
        }

        // Create reservation
        const result = await db.query(
          `INSERT INTO reservations 
           (student_id, room_id, start_time, end_time, status, created_at) 
           VALUES ($1, $2, $3, $4, 'active', NOW()) 
           RETURNING *`,
          [student.rows[0].id, roomId, startTime, endTime]
        );

        return res.json({
          success: true,
          message: 'Reservation created successfully',
          reservation: result.rows[0],
        });
      } catch (dbError) {
        console.warn('Database query failed, using mock mode:', dbError.message);
        // Fall through to mock mode
      }
    }

    // Mock mode
    // Check for conflicts
    const conflict = mockReservations.some(res => {
      if (res.room_id !== parseInt(roomId) || res.status !== 'active') return false;
      const resStart = new Date(res.start_time);
      const resEnd = new Date(res.end_time);
      const newStart = new Date(startTime);
      const newEnd = new Date(endTime);
      return !(newEnd <= resStart || newStart >= resEnd);
    });

    if (conflict) {
      return res.status(409).json({ error: 'Room not available for selected time' });
    }

    // Create mock reservation
    const room = mockRooms.find(r => r.id === parseInt(roomId));
    const reservation = {
      id: reservationIdCounter++,
      student_id: studentId,
      student_name: `Student ${studentId}`,
      room_id: parseInt(roomId),
      room_name: room ? room.name : `Room ${roomId}`,
      building: room ? room.building : 'Unknown',
      start_time: startTime,
      end_time: endTime,
      status: 'active',
      created_at: new Date().toISOString(),
      checked_in_at: null,
      cancelled_at: null,
    };

    mockReservations.push(reservation);

    res.json({
      success: true,
      message: 'Reservation created successfully',
      reservation: reservation,
    });
  } catch (error) {
    console.error('Reservation creation error:', error);
    res.status(500).json({ error: 'Failed to create reservation' });
  }
});

/**
 * GET /api/reservations/student/:studentId
 * Get all reservations for a student
 */
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const db = req.app.locals.db;

    if (db) {
      try {
        const result = await db.query(
          `SELECT r.*, rm.name as room_name, rm.building 
           FROM reservations r
           JOIN students s ON r.student_id = s.id
           JOIN rooms rm ON r.room_id = rm.id
           WHERE s.student_id = $1
           ORDER BY r.start_time DESC`,
          [studentId]
        );

        return res.json({
          success: true,
          reservations: result.rows,
        });
      } catch (dbError) {
        console.warn('Database query failed, using mock mode:', dbError.message);
      }
    }

    // Mock mode
    const reservations = mockReservations
      .filter(r => r.student_id === studentId)
      .sort((a, b) => new Date(b.start_time) - new Date(a.start_time));

    res.json({
      success: true,
      reservations: reservations,
    });
  } catch (error) {
    console.error('Fetch reservations error:', error);
    res.status(500).json({ error: 'Failed to fetch reservations' });
  }
});

/**
 * POST /api/reservations/:id/checkin
 * Check in to a reservation
 */
router.post('/:id/checkin', async (req, res) => {
  try {
    const { id } = req.params;
    const db = req.app.locals.db;

    if (db) {
      try {
        const result = await db.query(
          `UPDATE reservations 
           SET checked_in_at = NOW() 
           WHERE id = $1 
           RETURNING *`,
          [id]
        );

        if (result.rows.length === 0) {
          return res.status(404).json({ error: 'Reservation not found' });
        }

        return res.json({
          success: true,
          message: 'Checked in successfully',
          reservation: result.rows[0],
        });
      } catch (dbError) {
        console.warn('Database query failed, using mock mode:', dbError.message);
      }
    }

    // Mock mode
    const reservation = mockReservations.find(r => r.id === parseInt(id));
    
    if (!reservation) {
      return res.status(404).json({ error: 'Reservation not found' });
    }

    reservation.checked_in_at = new Date().toISOString();

    res.json({
      success: true,
      message: 'Check-in successful',
      reservation: reservation,
    });
  } catch (error) {
    console.error('Check-in error:', error);
    res.status(500).json({ error: 'Failed to check in' });
  }
});

/**
 * DELETE /api/reservations/:id
 * Cancel a reservation
 */
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const db = req.app.locals.db;
    const creditEngine = req.app.locals.creditEngine;

    if (db) {
      try {
        const reservation = await db.query(
          'SELECT * FROM reservations WHERE id = $1',
          [id]
        );

        if (reservation.rows.length === 0) {
          return res.status(404).json({ error: 'Reservation not found' });
        }

        // Update reservation status
        await db.query(
          `UPDATE reservations 
           SET status = 'cancelled', cancelled_at = NOW() 
           WHERE id = $1`,
          [id]
        );

        // Adjust credit score based on cancellation timing
        if (creditEngine) {
          await creditEngine.handleCancellation(reservation.rows[0]);
        }

        return res.json({
          success: true,
          message: 'Reservation cancelled successfully',
        });
      } catch (dbError) {
        console.warn('Database query failed, using mock mode:', dbError.message);
      }
    }

    // Mock mode
    const reservation = mockReservations.find(r => r.id === parseInt(id));

    if (!reservation) {
      return res.status(404).json({ error: 'Reservation not found' });
    }

    reservation.status = 'cancelled';
    reservation.cancelled_at = new Date().toISOString();

    res.json({
      success: true,
      message: 'Reservation cancelled',
    });
  } catch (error) {
    console.error('Cancellation error:', error);
    res.status(500).json({ error: 'Failed to cancel reservation' });
  }
});

module.exports = router;
