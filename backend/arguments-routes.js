/**
 * Arguments Routes - Phase 6: AI Scoring Flow
 * 
 * Endpoints:
 * POST   /api/arguments/submit     - Submit argument for AI scoring
 * GET    /api/arguments/:id        - Get argument with scores
 * GET    /api/debates/:id/scores   - Get all scores for a debate
 * GET    /api/users/:id/scores     - Get user's score history
 */

import express from 'express';
import { body, param, validationResult } from 'express-validator';
import { authenticateToken } from './auth.js';
import { dbRun, dbGet, dbAll } from './db.js';
import { scoreArgument } from './ai-scoring.js';

const router = express.Router();

/**
 * @route   POST /api/arguments/submit
 * @desc    Submit an argument for AI scoring
 * @access  Private (authenticated users)
 * @body    {
 *   debateId: string,
 *   argumentText: string,
 *   debateTopic?: string,
 *   aiProvider?: 'openai' | 'claude' | 'ollama' | 'mock'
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
      .isLength({ min: 10, max: 5000 }).withMessage('Argument must be 10-5000 characters'),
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
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array().map(e => ({ field: e.param, message: e.msg }))
        });
      }

      const { debateId, argumentText, debateTopic = '', aiProvider = 'mock' } = req.body;
      const userId = req.user.userId;

      // Verify debate exists
      const debate = await dbGet('SELECT * FROM debates WHERE id = ?', [debateId]);
      if (!debate) {
        return res.status(404).json({
          success: false,
          message: 'Debate not found'
        });
      }

      // Verify user is participant in debate
      const participant = await dbGet(
        'SELECT * FROM debate_participants WHERE debate_id = ? AND user_id = ?',
        [debateId, userId]
      );
      if (!participant) {
        return res.status(403).json({
          success: false,
          message: 'You are not a participant in this debate'
        });
      }

      // Create argument/message record first
      const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      try {
        await dbRun(
          `INSERT INTO messages (id, debate_id, user_id, message_text, argument_type, created_at)
           VALUES (?, ?, ?, ?, ?, datetime('now'))`,
          [messageId, debateId, userId, argumentText, 'text']
        );
      } catch (error) {
        console.error('Error creating message:', error);
        return res.status(500).json({
          success: false,
          message: 'Failed to save argument'
        });
      }

      // Score the argument
      let scoringResult;
      try {
        console.log(`🔄 Scoring argument with ${aiProvider}...`);
        scoringResult = await scoreArgument(argumentText, debateTopic || debate.title, aiProvider);
      } catch (error) {
        console.error('Scoring error:', error.message);
        // Even if scoring fails, we still return the message
        // Update message to mark scoring as failed
        return res.status(400).json({
          success: false,
          message: `Scoring failed: ${error.message}`,
          messageId: messageId
        });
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

        // Update user stats
        const userStats = await dbGet('SELECT * FROM user_stats WHERE user_id = ?', [userId]);
        if (userStats) {
          const newAvgScore = (userStats.average_score * userStats.total_debates + scoringResult.scores.overall_score) / (userStats.total_debates + 1);
          await dbRun(
            `UPDATE user_stats 
             SET average_score = ?, total_points = total_points + ?, longest_argument_chars = ?
             WHERE user_id = ?`,
            [newAvgScore, Math.round(scoringResult.scores.overall_score), Math.max(userStats.longest_argument_chars, argumentText.length), userId]
          );
        }
      } catch (error) {
        console.error('Error saving scores:', error);
        return res.status(500).json({
          success: false,
          message: 'Failed to save scoring results',
          messageId: messageId
        });
      }

      res.status(201).json({
        success: true,
        message: 'Argument submitted and scored successfully',
        data: {
          messageId: messageId,
          debateId: debateId,
          userId: userId,
          argumentText: argumentText,
          scores: scoringResult.scores,
          aiProvider: scoringResult.provider,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Submit argument error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to process argument'
      });
    }
  }
);

/**
 * @route   GET /api/arguments/debate/:debateId
 * @desc    Get all argument scores for a debate
 * @access  Public
 * @query   { page?: number, limit?: number }
 */
router.get(
  '/debate/:debateId',
  [
    param('debateId')
      .trim()
      .notEmpty().withMessage('Debate ID is required')
  ],
  async (req, res) => {
    try {
      const { debateId } = req.params;
      const { page = 1, limit = 20 } = req.query;
      const offset = (page - 1) * limit;

      // Verify debate exists
      const debate = await dbGet('SELECT * FROM debates WHERE id = ?', [debateId]);
      if (!debate) {
        return res.status(404).json({
          success: false,
          message: 'Debate not found'
        });
      }

      // Get all messages with scores for this debate
      const messagesWithScores = await dbAll(
        `SELECT 
           m.id as messageId,
           m.user_id as userId,
           m.message_text as argumentText,
           m.created_at as createdAt,
           u.name as userName,
           ds.logic_score,
           ds.evidence_score,
           ds.tone_score,
           ds.persuasiveness_score,
           ds.overall_score,
           ds.ai_feedback,
           ds.scored_at as scoredAt
         FROM messages m
         LEFT JOIN users u ON m.user_id = u.id
         LEFT JOIN debate_scores ds ON m.id = ds.message_id
         WHERE m.debate_id = ?
         ORDER BY m.created_at DESC
         LIMIT ? OFFSET ?`,
        [debateId, parseInt(limit), offset]
      );

      // Get count
      const countResult = await dbGet('SELECT COUNT(*) as count FROM messages WHERE debate_id = ?', [debateId]);

      res.status(200).json({
        success: true,
        data: messagesWithScores,
        debate: {
          id: debate.id,
          title: debate.title,
          topic: debate.topic,
          status: debate.status
        },
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.count,
          pages: Math.ceil(countResult.count / limit)
        }
      });
    } catch (error) {
      console.error('Get debate scores error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve debate scores'
      });
    }
  }
);

/**
 * @route   GET /api/users/:id/scores
 * @desc    Get user's score history and statistics
 * @access  Public
 */
router.get(
  '/user/:userId/scores',
  [
    param('userId')
      .isInt().withMessage('Invalid user ID')
  ],
  async (req, res) => {
    try {
      const { userId } = req.params;

      // Verify user exists
      const user = await dbGet('SELECT id, name, email FROM users WHERE id = ?', [userId]);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Get user stats
      const stats = await dbGet('SELECT * FROM user_stats WHERE user_id = ?', [userId]);

      // Get top 10 highest-scoring arguments
      const topArguments = await dbAll(
        `SELECT 
           ds.overall_score,
           ds.logic_score,
           ds.evidence_score,
           ds.tone_score,
           ds.persuasiveness_score,
           ds.ai_feedback,
           d.title as debateTitle,
           ds.scored_at
         FROM debate_scores ds
         LEFT JOIN debates d ON ds.debate_id = d.id
         WHERE ds.user_id = ?
         ORDER BY ds.overall_score DESC
         LIMIT 10`,
        [userId]
      );

      // Calculate statistics
      const allScores = await dbAll(
        'SELECT overall_score FROM debate_scores WHERE user_id = ? ORDER BY scored_at DESC',
        [userId]
      );

      const scores = allScores.map(s => s.overall_score);
      const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
      const maxScore = Math.max(...scores, 0);
      const minScore = Math.min(...scores, 100);

      res.status(200).json({
        success: true,
        data: {
          user: user,
          stats: stats,
          scoreHistory: {
            total: scores.length,
            average: Math.round(avgScore),
            highest: maxScore,
            lowest: minScore
          },
          topArguments: topArguments
        }
      });
    } catch (error) {
      console.error('Get user scores error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve user scores'
      });
    }
  }
);

/**
 * @route   GET /api/arguments/:id
 * @desc    Get argument with AI scores (must be after more specific routes)
 * @access  Public
 */
router.get(
  '/:id',
  [
    param('id')
      .trim()
      .notEmpty().withMessage('Argument ID is required')
  ],
  async (req, res) => {
    try {
      const { id } = req.params;

      // Get message
      const message = await dbGet('SELECT * FROM messages WHERE id = ?', [id]);
      if (!message) {
        return res.status(404).json({
          success: false,
          message: 'Argument not found'
        });
      }

      // Get scores
      const scores = await dbGet('SELECT * FROM debate_scores WHERE message_id = ?', [id]);

      // Get user info
      const user = await dbGet('SELECT id, name, email FROM users WHERE id = ?', [message.user_id]);

      res.status(200).json({
        success: true,
        data: {
          id: message.id,
          debateId: message.debate_id,
          user: user,
          argumentText: message.message_text,
          scores: scores || null,
          createdAt: message.created_at
        }
      });
    } catch (error) {
      console.error('Get argument error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve argument'
      });
    }
  }
);

export default router;
