import express from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { authenticateToken, requireRole, requireTier } from './auth.js';
import { dbRun, dbGet, dbAll } from './db.js';

const router = express.Router();

/**
 * @route   POST /api/debates
 * @desc    Create a new debate
 * @access  Private (authenticated users)
 * @body    { title: string, description: string, durationMinutes?: number }
 */
router.post(
  '/',
  authenticateToken,
  [
    body('title')
      .trim()
      .notEmpty().withMessage('Debate title is required')
      .isLength({ min: 3, max: 200 }).withMessage('Title must be 3-200 characters'),
    body('description')
      .trim()
      .optional()
      .isLength({ max: 1000 }).withMessage('Description must not exceed 1000 characters'),
    body('durationMinutes')
      .optional()
      .isInt({ min: 1, max: 120 }).withMessage('Duration must be 1-120 minutes')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array().map(e => ({ field: e.param, message: e.msg }))
        });
      }

      const { title, description, durationMinutes = 5 } = req.body;
      const debateId = `debate_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Create debate
      await dbRun(
        `INSERT INTO debates (id, title, description, created_by_id, duration_minutes, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [debateId, title, description || null, req.user.userId, durationMinutes, 'pending']
      );

      // Add creator as a participant (with 'creator' role)
      await dbRun(
        `INSERT INTO debate_participants (debate_id, user_id, role)
         VALUES (?, ?, ?)`,
        [debateId, req.user.userId, 'creator']
      );

      res.status(201).json({
        success: true,
        message: 'Debate created successfully',
        data: {
          id: debateId,
          title,
          description,
          durationMinutes,
          status: 'pending',
          createdAt: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Create debate error:', error.message);
      res.status(500).json({
        success: false,
        message: 'Failed to create debate'
      });
    }
  }
);

/**
 * @route   GET /api/debates
 * @desc    Get all debates or filtered debates
 * @access  Public
 * @query   { status?: 'pending'|'active'|'completed', page?: number, limit?: number }
 */
router.get(
  '/',
  [
    query('status')
      .optional()
      .isIn(['pending', 'active', 'completed']).withMessage('Invalid status'),
    query('page')
      .optional()
      .isInt({ min: 1 }).withMessage('Page must be >= 1'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 }).withMessage('Limit must be 1-100')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array().map(e => ({ field: e.param, message: e.msg }))
        });
      }

      const { status, page = 1, limit = 20 } = req.query;
      const offset = (page - 1) * limit;

      // Build query
      let query = 'SELECT * FROM debates';
      const params = [];

      if (status) {
        query += ' WHERE status = ?';
        params.push(status);
      }

      query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
      params.push(parseInt(limit), offset);

      const debates = await dbAll(query, params);

      // Normalize debates response
      const normalizedDebates = debates.map(debate => ({
        id: debate.id,
        title: debate.title,
        description: debate.description,
        createdBy: debate.created_by_id,
        status: debate.status,
        durationMinutes: debate.duration_minutes || 5,
        createdAt: debate.created_at,
        startedAt: debate.started_at,
        debaters: [],
        spectators: []
      }));

      // Get total count
      let countQuery = 'SELECT COUNT(*) as count FROM debates';
      if (status) {
        countQuery += ' WHERE status = ?';
      }
      const countResult = await dbGet(
        countQuery,
        status ? [status] : []
      );

      res.status(200).json({
        success: true,
        data: normalizedDebates,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.count,
          pages: Math.ceil(countResult.count / limit)
        }
      });
    } catch (error) {
      console.error('Get debates error:', error.message);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch debates'
      });
    }
  }
);

/**
 * @route   GET /api/debates/leaderboard/all
 * @desc    Get leaderboard for active debates
 * @access  Public
 */
router.get(
  '/leaderboard/all',
  async (req, res) => {
    try {
      const leaderboard = await dbAll(
        `SELECT u.id, u.name, u.email, 
                COALESCE(us.total_debates, 0) as total_debates,
                COALESCE(us.debates_won, 0) as debates_won,
                COALESCE(us.total_points, 0) as total_points,
                COALESCE(us.average_score, 0) as average_score,
                CASE WHEN us.total_debates > 0 
                     THEN ROUND((us.debates_won * 100.0) / us.total_debates, 2)
                     ELSE 0 END as win_rate
         FROM users u
         LEFT JOIN user_stats us ON u.id = us.user_id
         WHERE u.is_active = 1
         ORDER BY us.total_points DESC, us.average_score DESC
         LIMIT 100`
      );

      res.status(200).json({
        success: true,
        data: leaderboard
      });
    } catch (error) {
      console.error('Get leaderboard error:', error.message);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch leaderboard'
      });
    }
  }
);

/**
 * @route   GET /api/debates/:debateId
 * @desc    Get a specific debate with details
 * @access  Public
 */
router.get('/:debateId', async (req, res) => {
  try {
    const { debateId } = req.params;

    const debate = await dbGet(
      'SELECT * FROM debates WHERE id = ?',
      [debateId]
    );

    if (!debate) {
      return res.status(404).json({
        success: false,
        message: 'Debate not found'
      });
    }

    // Get participants
    const participants = await dbAll(
      `SELECT dp.user_id, dp.role, u.name, u.email FROM debate_participants dp
       JOIN users u ON dp.user_id = u.id WHERE dp.debate_id = ?`,
      [debateId]
    );

    // Get messages count and participants count
    const messageCount = await dbGet(
      'SELECT COUNT(*) as count FROM messages WHERE debate_id = ?',
      [debateId]
    );

    // Normalize response
    const debaters = participants.filter(p => p.role === 'debater_A' || p.role === 'debater_B');
    const spectators = participants.filter(p => p.role === 'spectator');

    res.status(200).json({
      success: true,
      data: {
        id: debate.id,
        title: debate.title,
        description: debate.description,
        createdBy: debate.created_by_id,
        status: debate.status,
        durationMinutes: debate.duration_minutes || 5,
        createdAt: debate.created_at,
        startedAt: debate.started_at,
        endedAt: debate.ended_at,
        debaters: debaters || [],
        spectators: spectators || [],
        participants,
        messageCount: messageCount.count
      }
    });
  } catch (error) {
    console.error('Get debate error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch debate'
    });
  }
});

/**
 * @route   POST /api/debates/:debateId/join
 * @desc    Join a debate as debater or spectator
 * @access  Private (authenticated users)
 * @body    { role?: 'debater' | 'spectator' }
 */
router.post(
  '/:debateId/join',
  authenticateToken,
  async (req, res) => {
    try {
      const { debateId } = req.params;
      const { role = 'spectator' } = req.body;

      // Validate role
      if (!['debater', 'spectator'].includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Role must be "debater" or "spectator"'
        });
      }

      // Check if debate exists
      const debate = await dbGet(
        'SELECT * FROM debates WHERE id = ?',
        [debateId]
      );

      if (!debate) {
        return res.status(404).json({
          success: false,
          message: 'Debate not found'
        });
      }

      // Check if user already in debate
      const existing = await dbGet(
        'SELECT * FROM debate_participants WHERE debate_id = ? AND user_id = ?',
        [debateId, req.user.userId]
      );

      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'You are already a participant in this debate'
        });
      }

      // Check debater slots if joining as debater
      let assignedRole = role;
      if (role === 'debater') {
        const debaters = await dbAll(
          'SELECT * FROM debate_participants WHERE debate_id = ? AND role IN ("debater_A", "debater_B")',
          [debateId]
        );

        if (debaters.length >= 2) {
          // Debate is full, join as spectator instead
          assignedRole = 'spectator';
        } else if (debaters.length === 0) {
          assignedRole = 'debater_A';
        } else {
          assignedRole = 'debater_B';
        }
      }

      // Add participant
      await dbRun(
        'INSERT INTO debate_participants (debate_id, user_id, role) VALUES (?, ?, ?)',
        [debateId, req.user.userId, assignedRole]
      );

      // If both debaters joined, update debate status to 'active'
      if (assignedRole === 'debater_B') {
        await dbRun(
          'UPDATE debates SET status = ?, started_at = CURRENT_TIMESTAMP WHERE id = ?',
          ['active', debateId]
        );
      }

      res.status(200).json({
        success: true,
        message: `Successfully joined debate as ${assignedRole}`,
        data: {
          debateId,
          role: assignedRole
        }
      });
    } catch (error) {
      console.error('Join debate error:', error.message);
      res.status(500).json({
        success: false,
        message: 'Failed to join debate'
      });
    }
  }
);

/**
 * @route   POST /api/debates/:debateId/leave
 * @desc    Leave a debate
 * @access  Private (authenticated users)
 */
router.post(
  '/:debateId/leave',
  authenticateToken,
  async (req, res) => {
    try {
      const { debateId } = req.params;

      // Remove participant
      const result = await dbRun(
        'DELETE FROM debate_participants WHERE debate_id = ? AND user_id = ?',
        [debateId, req.user.userId]
      );

      if (result.changes === 0) {
        return res.status(404).json({
          success: false,
          message: 'You are not a participant in this debate'
        });
      }

      res.status(200).json({
        success: true,
        message: 'Successfully left the debate'
      });
    } catch (error) {
      console.error('Leave debate error:', error.message);
      res.status(500).json({
        success: false,
        message: 'Failed to leave debate'
      });
    }
  }
);

/**
 * @route   DELETE /api/debates/:debateId
 * @desc    Delete a debate (only creator or admin)
 * @access  Private (authenticated users)
 */
router.delete(
  '/:debateId',
  authenticateToken,
  async (req, res) => {
    try {
      const { debateId } = req.params;

      // Get debate
      const debate = await dbGet(
        'SELECT created_by_id FROM debates WHERE id = ?',
        [debateId]
      );

      if (!debate) {
        return res.status(404).json({
          success: false,
          message: 'Debate not found'
        });
      }

      // Check authorization
      if (debate.created_by_id !== req.user.userId && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Only the creator or admin can delete this debate'
        });
      }

      // Delete debate and related data
      await dbRun('DELETE FROM messages WHERE debate_id = ?', [debateId]);
      await dbRun('DELETE FROM debate_participants WHERE debate_id = ?', [debateId]);
      await dbRun('DELETE FROM debate_scores WHERE debate_id = ?', [debateId]);
      await dbRun('DELETE FROM debates WHERE id = ?', [debateId]);

      res.status(200).json({
        success: true,
        message: 'Debate deleted successfully'
      });
    } catch (error) {
      console.error('Delete debate error:', error.message);
      res.status(500).json({
        success: false,
        message: 'Failed to delete debate'
      });
    }
  }
);

export default router;
