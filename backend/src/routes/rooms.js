/**
 * Room Routes
 * Handles room availability, search, and information
 */

const express = require('express');
const router = express.Router();

// Mock room data from UMKC Library
const mockRooms = [
  {
    id: 1,
    name: 'Study Room A',
    building: 'Library',
    capacity: 4,
    equipment: 'Whiteboard, Large Screen',
    floor: 2,
  },
  {
    id: 2,
    name: 'Study Room B',
    building: 'Library',
    capacity: 6,
    equipment: 'Whiteboard, Large Screen, Computer',
    floor: 2,
  },
  {
    id: 3,
    name: 'Conference Room 101',
    building: 'Student Center',
    capacity: 8,
    equipment: 'Projector, Conference Phone',
    floor: 1,
  },
  {
    id: 4,
    name: 'Discussion Room One',
    building: 'Library',
    capacity: 4,
    equipment: 'Whiteboard, Projector',
    floor: 3,
  },
  {
    id: 5,
    name: 'Discussion Room Two',
    building: 'Library',
    capacity: 2,
    equipment: 'Whiteboard',
    floor: 3,
  },
];

// Mock reservations for testing
let mockReservations = [];

/**
 * GET /api/rooms
 * Get all available rooms
 */
router.get('/', async (req, res) => {
  try {
    const { startTime, endTime, capacity } = req.query;
    const db = req.app.locals.db;

    // If database is available, use it
    if (db) {
      try {
        let query = 'SELECT * FROM rooms WHERE 1=1';
        const params = [];

        // Filter by capacity
        if (capacity) {
          params.push(capacity);
          query += ` AND capacity >= $${params.length}`;
        }

        // Check availability
        if (startTime && endTime) {
          params.push(startTime, endTime);
          query += ` AND id NOT IN (
            SELECT room_id FROM reservations 
            WHERE status = 'active'
            AND ($${params.length - 1}, $${params.length}) OVERLAPS (start_time, end_time)
          )`;
        }

        query += ' ORDER BY name';

        const result = await db.query(query, params);

        return res.json({
          success: true,
          rooms: result.rows,
        });
      } catch (dbError) {
        console.warn('Database query failed, using mock mode:', dbError.message);
        // Fall through to mock mode
      }
    }

    // Mock mode - filter rooms
    let rooms = [...mockRooms];

    if (capacity) {
      rooms = rooms.filter(r => r.capacity >= parseInt(capacity));
    }

    if (startTime && endTime) {
      const start = new Date(startTime);
      const end = new Date(endTime);
      
      rooms = rooms.filter(room => {
        const conflict = mockReservations.some(res => {
          if (res.room_id !== room.id || res.status !== 'active') return false;
          const resStart = new Date(res.start_time);
          const resEnd = new Date(res.end_time);
          return !(end <= resStart || start >= resEnd);
        });
        return !conflict;
      });
    }

    res.json({
      success: true,
      rooms: rooms.sort((a, b) => a.name.localeCompare(b.name)),
    });
  } catch (error) {
    console.error('Fetch rooms error:', error);
    res.status(500).json({ error: 'Failed to fetch rooms' });
  }
});

/**
 * GET /api/rooms/:id
 * Get room details
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const db = req.app.locals.db;

    if (db) {
      try {
        const result = await db.query(
          'SELECT * FROM rooms WHERE id = $1',
          [id]
        );

        if (result.rows.length === 0) {
          return res.status(404).json({ error: 'Room not found' });
        }

        return res.json({
          success: true,
          room: result.rows[0],
        });
      } catch (dbError) {
        console.warn('Database query failed, using mock mode:', dbError.message);
      }
    }

    // Mock mode
    const room = mockRooms.find(r => r.id === parseInt(id));
    
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    res.json({
      success: true,
      room: room,
    });
  } catch (error) {
    console.error('Fetch room error:', error);
    res.status(500).json({ error: 'Failed to fetch room' });
  }
});

/**
 * GET /api/rooms/:id/availability
 * Get room availability schedule
 */
router.get('/:id/availability', async (req, res) => {
  try {
    const { id } = req.params;
    const { date } = req.query;
    const db = req.app.locals.db;

    const startOfDay = new Date(date || new Date());
    startOfDay.setHours(0, 0, 0, 0);
    
    const endOfDay = new Date(startOfDay);
    endOfDay.setHours(23, 59, 59, 999);

    if (db) {
      try {
        const result = await db.query(
          `SELECT * FROM reservations 
           WHERE room_id = $1 
           AND status = 'active'
           AND start_time >= $2 
           AND start_time <= $3
           ORDER BY start_time`,
          [id, startOfDay, endOfDay]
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
    const reservations = mockReservations.filter(res => {
      if (res.room_id !== parseInt(id) || res.status !== 'active') return false;
      const resStart = new Date(res.start_time);
      return resStart >= startOfDay && resStart <= endOfDay;
    }).sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

    res.json({
      success: true,
      reservations: reservations,
    });
  } catch (error) {
    console.error('Fetch availability error:', error);
    res.status(500).json({ error: 'Failed to fetch availability' });
  }
});

module.exports = router;
module.exports.mockReservations = mockReservations;
