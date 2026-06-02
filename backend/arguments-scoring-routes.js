/**
 * Arguments & Scoring Routes - Phase 6: Complete AI Scoring Flow
 * 
 * Enhanced endpoints with comprehensive error handling and response normalization
 * 
 * Endpoints:
 * POST   /api/arguments/submit           - Submit argument for AI scoring
 * GET    /api/arguments/:id              - Get argument with scores
 * GET    /api/debates/:id/arguments      - Get all arguments for a debate with scores
 * GET    /api/users/:id/argument-history - Get user's argument score history
 * GET    /api/users/:id/stats            - Get user's overall statistics
 * DELETE /api/arguments/:id              - Delete argument (admin or author only)
 */

import express from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { authenticateToken } from './auth.js';
import { dbRun, dbGet, dbAll } from './db.js';
import { scoreArgument } from './ai-scoring.js';

const router = express.Router();

// ==================== ERROR HANDLING ====================

/**
 * Format validation errors
 */
const formatValidationErrors = (errors) => {
  return errors.array().map(e => ({
    field: e.param,
    message: e.msg,
    value: e.value
  }));
};

/**
 * Send error response with consistent format
 */
const sendErrorResponse = (res, statusCode, message, details = null) => {
  res.status(statusCode).json({
    success: false,
    message,
    ...(details && { details })
  });
};

// ==================== ROUTES ====================

/**
 * @route   POST /api/arguments/submit
 * @desc    Submit an argument for AI scoring (comprehensive version)
 * @access  Private (authenticated users)
 * @body    {
 *   debateId: string (required),
 *   argumentText: string (required, 10-5000 chars),
 *   debateTopic?: string (max 200 chars),
 *   aiProvider?: 'openai' | 'claude' | 'ollama' | 'mock' (default: mock)
 * }
 * @returns {
 *   success: boolean,
 *   message: string,
 *   data: {
 *     messageId: string,
 *     debateId: string,
 *     userId: number,
 *     argumentText: string,
 *     scores: {
 *       logic_score: number,
 *       evidence_score: number,
 *       tone_score: number,
 *       persuasiveness_score: number,
 *       overall_score: number,
 *       feedback: string
 *     },
 *     aiProvider: string,
 *     timestamp: ISO string
 *   }
 * }
 */
router.post(
  '/submit',
  authenticateToken,
  [
    body('debateId')
      .trim()
      .notEmpty().withMessage('Debate ID is required'),
    body('argumentText')
      .trim()
      .notEmpty().withMessage('Argument text is required')
      .isLength({ min: 10 }).withMessage('Argument must be at least 10 characters')
      .isLength({ max: 5000 }).withMessage('Argument must not exceed 5000 characters'),
    body('debateTopic')
      .optional()
      .trim()
      .isLength({ max: 200 }).withMessage('Topic must not exceed 200 characters'),
    body('aiProvider')
      .optional()
      .isIn(['openai', 'claude', 'ollama', 'mock']).withMessage('Invalid AI provider')
  ],
  async (req, res) => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return sendErrorResponse(res, 400, 'Validation failed', formatValidationErrors(errors));
      }

      const { debateId, argumentText, debateTopic = '', aiProvider = 'mock' } = req.body;
      const userId = req.user.userId;

      // Verify debate exists
      const debate = await dbGet('SELECT * FROM debates WHERE id = ?', [debateId]);
      if (!debate) {
        return sendErrorResponse(res, 404, 'Debate not found');
      }

      // Verify user is participant in debate
      const participant = await dbGet(
        'SELECT * FROM debate_participants WHERE debate_id = ? AND user_id = ?',
        [debateId, userId]
      );
      if (!participant) {
        return sendErrorResponse(res, 403, 'You are not a participant in this debate');
      }

      // Create argument/message record
      const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      try {
        await dbRun(
          `INSERT INTO messages (id, debate_id, user_id, message_text, argument_type, created_at)
           VALUES (?, ?, ?, ?, ?, datetime('now'))`,
          [messageId, debateId, userId, argumentText, 'text']
        );
      } catch (error) {
        console.error('❌ Error creating message:', error);
        return sendErrorResponse(res, 500, 'Failed to save argument', error.message);
      }

      // Score the argument with timeout handling
      let scoringResult;
      try {
        console.log(`🔄 Scoring argument with ${aiProvider}...`);
        
        // Implement timeout for AI API calls (30 seconds max)
        const scoringPromise = scoreArgument(argumentText, debateTopic || debate.title, aiProvider);
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('AI scoring request timed out after 30 seconds')), 30000)
        );
        
        scoringResult = await Promise.race([scoringPromise, timeoutPromise]);
        console.log(`✅ Scoring completed for argument ${messageId}`);
      } catch (error) {
        console.error('❌ Scoring error:', error.message);
        
        // Delete the message if scoring fails
        try {
          await dbRun('DELETE FROM messages WHERE id = ?', [messageId]);
        } catch (deleteError) {
          console.error('Error cleaning up failed message:', deleteError);
        }
        
        return sendErrorResponse(res, 400, `Scoring failed: ${error.message}`);
      }

      // Save scores to database
      try {
        await dbRun(
          `INSERT INTO debate_scores 
           (debate_id, user_id, message_id, logic_score, evidence_score, tone_score, persuasiveness_score, overall_score, ai_feedback, scored_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
          [
            debateId,
            userId,
            messageId,
            scoringResult.scores.logic_score,
            scoringResult.scores.evidence_score,
            scoringResult.scores.tone_score,
            scoringResult.scores.persuasiveness_score,
            scoringResult.scores.overall_score,
            scoringResult.scores.feedback
          ]
        );

        console.log(`✅ Scores saved for message ${messageId}`);

        // Update or create user stats
        const userStats = await dbGet('SELECT * FROM user_stats WHERE user_id = ?', [userId]);
        
        if (userStats) {
          const newArgCount = userStats.total_debates + 1;
          const newAvgScore = (userStats.average_score * userStats.total_debates + scoringResult.scores.overall_score) / newArgCount;
          const newLongestArg = Math.max(userStats.longest_argument_chars, argumentText.length);
          
          await dbRun(
            `UPDATE user_stats 
             SET average_score = ?, total_debates = ?, total_points = total_points + ?, longest_argument_chars = ?, updated_at = datetime('now')
             WHERE user_id = ?`,
            [newAvgScore, newArgCount, Math.round(scoringResult.scores.overall_score), newLongestArg, userId]
          );
        } else {
          // Create new user stats
          await dbRun(
            `INSERT INTO user_stats (user_id, total_debates, average_score, longest_argument_chars, updated_at)
             VALUES (?, 1, ?, ?, datetime('now'))`,
            [userId, scoringResult.scores.overall_score, argumentText.length]
          );
        }

        console.log(`✅ User stats updated for user ${userId}`);
      } catch (error) {
        console.error('❌ Error saving scores:', error);
        return sendErrorResponse(res, 500, 'Failed to save scoring results', error.message);
      }

      res.status(201).json({
        success: true,
        message: 'Argument submitted and scored successfully',
        data: {
          messageId: messageId,
          debateId: debateId,
          userId: userId,
          argumentText: argumentText.substring(0, 200) + (argumentText.length > 200 ? '...' : ''),
          scores: scoringResult.scores,
          aiProvider: scoringResult.provider,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('❌ Submit argument error:', error);
      sendErrorResponse(res, 500, 'Failed to process argument', error.message);
    }
  }
);

/**
 * @route   GET /api/arguments/debate/:debateId
 * @desc    Get all arguments for a debate with scores
 * @access  Public
 * @query   { page: number (default 1), limit: number (default 20), sortBy: 'recent|score|votes' }
 */
router.get(
  '/debate/:debateId',
  [
    param('debateId')
      .trim()
      .notEmpty().withMessage('Debate ID is required'),
    query('page')
      .optional()
      .isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('sortBy')
      .optional()
      .isIn(['recent', 'score', 'votes']).withMessage('Invalid sort option')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return sendErrorResponse(res, 400, 'Validation failed', formatValidationErrors(errors));
      }

      const { debateId } = req.params;
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;
      const sortBy = req.query.sortBy || 'recent';
      const offset = (page - 1) * limit;

      // Verify debate exists
      const debate = await dbGet('SELECT * FROM debates WHERE id = ?', [debateId]);
      if (!debate) {
        return sendErrorResponse(res, 404, 'Debate not found');
      }

      // Determine sort order
      let orderBy = 'm.created_at DESC';
      switch (sortBy) {
        case 'score':
          orderBy = 'ds.overall_score DESC, m.created_at DESC';
          break;
        case 'votes':
          orderBy = 'm.votes_count DESC, m.created_at DESC';
          break;
        default:
          orderBy = 'm.created_at DESC';
      }

      // Get all messages with scores for this debate
      const messagesWithScores = await dbAll(
        `SELECT 
           m.id as messageId,
           m.user_id as userId,
           m.message_text as argumentText,
           m.argument_type as argumentType,
           m.votes_count as votes,
           m.created_at as createdAt,
           u.name as userName,
           ds.logic_score as logicScore,
           ds.evidence_score as evidenceScore,
           ds.tone_score as toneScore,
           ds.persuasiveness_score as persuasivenessScore,
           ds.overall_score as overallScore,
           ds.ai_feedback as feedback,
           ds.scored_at as scoredAt
         FROM messages m
         LEFT JOIN users u ON m.user_id = u.id
         LEFT JOIN debate_scores ds ON m.id = ds.message_id
         WHERE m.debate_id = ?
         ORDER BY ${orderBy}
         LIMIT ? OFFSET ?`,
        [debateId, parseInt(limit), offset]
      );

      // Get total count
      const countResult = await dbGet('SELECT COUNT(*) as count FROM messages WHERE debate_id = ?', [debateId]);

      res.status(200).json({
        success: true,
        data: messagesWithScores,
        debate: {
          id: debate.id,
          title: debate.title,
          status: debate.status,
          createdAt: debate.created_at,
          startedAt: debate.started_at
        },
        pagination: {
          page,
          limit,
          total: countResult.count,
          pages: Math.ceil(countResult.count / limit)
        }
      });
    } catch (error) {
      console.error('❌ Get debate arguments error:', error);
      sendErrorResponse(res, 500, 'Failed to retrieve debate arguments', error.message);
    }
  }
);

/**
 * @route   GET /api/users/:id/argument-history
 * @desc    Get user's argument score history
 * @access  Public
 * @query   { page: number (default 1), limit: number (default 10) }
 */
router.get(
  '/user/:userId/argument-history',
  [
    param('userId')
      .isInt().withMessage('Invalid user ID'),
    query('page')
      .optional()
      .isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return sendErrorResponse(res, 400, 'Validation failed', formatValidationErrors(errors));
      }

      const { userId } = req.params;
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const offset = (page - 1) * limit;

      // Verify user exists
      const user = await dbGet('SELECT id, name, email FROM users WHERE id = ?', [userId]);
      if (!user) {
        return sendErrorResponse(res, 404, 'User not found');
      }

      // Get user's arguments with scores
      const arguments_ = await dbAll(
        `SELECT 
           m.id as messageId,
           m.message_text as argumentText,
           m.created_at as submittedAt,
           m.votes_count as votes,
           d.id as debateId,
           d.title as debateTitle,
           ds.logic_score as logicScore,
           ds.evidence_score as evidenceScore,
           ds.tone_score as toneScore,
           ds.persuasiveness_score as persuasivenessScore,
           ds.overall_score as overallScore,
           ds.ai_feedback as feedback
         FROM messages m
         LEFT JOIN debates d ON m.debate_id = d.id
         LEFT JOIN debate_scores ds ON m.id = ds.message_id
         WHERE m.user_id = ?
         ORDER BY m.created_at DESC
         LIMIT ? OFFSET ?`,
        [userId, limit, offset]
      );

      // Get total count
      const countResult = await dbGet('SELECT COUNT(*) as count FROM messages WHERE user_id = ?', [userId]);

      res.status(200).json({
        success: true,
        user: user,
        arguments: arguments_,
        pagination: {
          page,
          limit,
          total: countResult.count,
          pages: Math.ceil(countResult.count / limit)
        }
      });
    } catch (error) {
      console.error('❌ Get user argument history error:', error);
      sendErrorResponse(res, 500, 'Failed to retrieve user argument history', error.message);
    }
  }
);

/**
 * @route   GET /api/users/:id/stats
 * @desc    Get user's overall statistics
 * @access  Public
 */
router.get(
  '/user/:userId/stats',
  [
    param('userId')
      .isInt().withMessage('Invalid user ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return sendErrorResponse(res, 400, 'Validation failed', formatValidationErrors(errors));
      }

      const { userId } = req.params;

      // Verify user exists
      const user = await dbGet('SELECT id, name, email FROM users WHERE id = ?', [userId]);
      if (!user) {
        return sendErrorResponse(res, 404, 'User not found');
      }

      // Get user stats
      const stats = await dbGet('SELECT * FROM user_stats WHERE user_id = ?', [userId]);

      // Get top 5 highest-scoring arguments
      const topArguments = await dbAll(
        `SELECT 
           ds.overall_score as overallScore,
           ds.logic_score as logicScore,
           ds.evidence_score as evidenceScore,
           ds.tone_score as toneScore,
           ds.persuasiveness_score as persuasivenessScore,
           d.title as debateTitle,
           ds.scored_at as scoredAt
         FROM debate_scores ds
         JOIN debates d ON ds.debate_id = d.id
         WHERE ds.user_id = ?
         ORDER BY ds.overall_score DESC
         LIMIT 5`,
        [userId]
      );

      res.status(200).json({
        success: true,
        user: user,
        stats: stats || {
          totalDebates: 0,
          debatesWon: 0,
          totalPoints: 0,
          averageScore: 0,
          longestArgumentChars: 0
        },
        topArguments: topArguments
      });
    } catch (error) {
      console.error('❌ Get user stats error:', error);
      sendErrorResponse(res, 500, 'Failed to retrieve user statistics', error.message);
    }
  }
);

/**
 * @route   DELETE /api/arguments/:id
 * @desc    Delete an argument (admin or author only)
 * @access  Private
 */
router.delete(
  '/:id',
  authenticateToken,
  [
    param('id')
      .trim()
      .notEmpty().withMessage('Argument ID is required')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return sendErrorResponse(res, 400, 'Validation failed', formatValidationErrors(errors));
      }

      const { id } = req.params;
      const userId = req.user.userId;

      // Get message
      const message = await dbGet('SELECT * FROM messages WHERE id = ?', [id]);
      if (!message) {
        return sendErrorResponse(res, 404, 'Argument not found');
      }

      // Check authorization (author or admin)
      if (message.user_id !== userId && req.user.role !== 'admin') {
        return sendErrorResponse(res, 403, 'You do not have permission to delete this argument');
      }

      // Delete associated scores
      await dbRun('DELETE FROM debate_scores WHERE message_id = ?', [id]);

      // Delete associated votes
      await dbRun('DELETE FROM message_votes WHERE message_id = ?', [id]);

      // Delete message
      await dbRun('DELETE FROM messages WHERE id = ?', [id]);

      res.status(200).json({
        success: true,
        message: 'Argument deleted successfully'
      });
    } catch (error) {
      console.error('❌ Delete argument error:', error);
      sendErrorResponse(res, 500, 'Failed to delete argument', error.message);
    }
  }
);

export default router;
