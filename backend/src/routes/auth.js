/**
 * Authentication Routes
 * Handles user login, registration, and authentication
 */

const express = require('express');
const router = express.Router();

// Mock students storage
let mockStudents = {};
let studentIdCounter = 1;

/**
 * POST /api/auth/login
 * Authenticate user with student ID
 */
router.post('/login', async (req, res) => {
  try {
    const { studentId } = req.body;
    const db = req.app.locals.db;

    // Auto-generate student ID if not provided
    const finalStudentId = studentId || `guest_${Date.now()}`;

    // If database is available, use it
    if (db) {
      try {
        const result = await db.query(
          'SELECT * FROM students WHERE student_id = $1',
          [finalStudentId]
        );

        if (result.rows.length === 0) {
          const newStudent = await db.query(
            `INSERT INTO students (student_id, credit_score, created_at) 
             VALUES ($1, 100, NOW()) 
             RETURNING *`,
            [finalStudentId]
          );

          return res.json({
            success: true,
            message: 'Account created successfully',
            student: {
              id: newStudent.rows[0].id,
              studentId: newStudent.rows[0].student_id,
              creditScore: newStudent.rows[0].credit_score,
              name: `Student ${finalStudentId}`,
            },
          });
        }

        return res.json({
          success: true,
          message: 'Login successful',
          student: {
            id: result.rows[0].id,
            studentId: result.rows[0].student_id,
            creditScore: result.rows[0].credit_score,
            name: result.rows[0].name || `Student ${finalStudentId}`,
          },
        });
      } catch (dbError) {
        console.warn('Database query failed, using mock mode:', dbError.message);
        // Fall through to mock mode
      }
    }

    // Mock mode - no database required
    if (!mockStudents[finalStudentId]) {
      mockStudents[finalStudentId] = {
        id: studentIdCounter++,
        studentId: finalStudentId,
        creditScore: 100,
        name: `Student ${finalStudentId}`,
      };
    }

    const student = mockStudents[finalStudentId];

    return res.json({
      success: true,
      message: 'Login successful (Demo Mode)',
      student: {
        id: student.id,
        studentId: student.studentId,
        creditScore: student.creditScore,
        name: student.name,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

module.exports = router;

/**
 * GET /api/auth/profile/:studentId
 * Get student profile
 */
router.get('/profile/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const db = req.app.locals.db;

    const result = await db.query(
      `SELECT s.*, 
              COUNT(r.id) as total_reservations,
              COUNT(CASE WHEN r.status = 'active' THEN 1 END) as active_reservations
       FROM students s
       LEFT JOIN reservations r ON s.id = r.student_id
       WHERE s.student_id = $1
       GROUP BY s.id`,
      [studentId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    res.json({
      success: true,
      student: result.rows[0],
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

module.exports = router;
