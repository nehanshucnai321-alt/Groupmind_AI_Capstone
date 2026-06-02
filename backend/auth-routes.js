import express from 'express';
import { body, validationResult } from 'express-validator';
import {
  hashPassword,
  verifyPassword,
  generateToken,
  authenticateToken,
  isValidEmail,
  getPasswordError,
  verifyToken
} from './auth.js';
import { dbRun, dbGet, dbAll } from './db.js';

const router = express.Router();

/**
 * @route   POST /api/auth/signup
 * @desc    Register a new user
 * @access  Public
 * @body    { name: string, email: string, password: string }
 */
router.post(
  '/signup',
  [
    body('name')
      .trim()
      .notEmpty().withMessage('Name is required')
      .isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
    body('email')
      .trim()
      .notEmpty().withMessage('Email is required')
      .custom(email => {
        if (!isValidEmail(email)) {
          throw new Error('Invalid email format');
        }
        return true;
      }),
    body('password')
      .notEmpty().withMessage('Password is required')
      .custom(password => {
        const error = getPasswordError(password);
        if (error) throw new Error(error);
        return true;
      })
  ],
  async (req, res) => {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array().map(e => ({ field: e.param, message: e.msg }))
        });
      }

      const { name, email, password } = req.body;

      // Check if user already exists
      const existingUser = await dbGet('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'User with this email already exists'
        });
      }

      // Hash password
      const passwordHash = await hashPassword(password);

      // Create user
      const result = await dbRun(
        'INSERT INTO users (email, name, password_hash, role, tier) VALUES (?, ?, ?, ?, ?)',
        [email.toLowerCase(), name, passwordHash, 'user', 'free']
      );

      const userId = result.id;

      // Initialize user stats
      await dbRun(
        'INSERT INTO user_stats (user_id, total_debates, debates_won, total_points) VALUES (?, ?, ?, ?)',
        [userId, 0, 0, 0]
      );

      // Generate JWT token
      const token = generateToken(userId, email.toLowerCase(), 'user');

      res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: {
          userId,
          email: email.toLowerCase(),
          name,
          role: 'user',
          tier: 'free',
          token
        }
      });
    } catch (error) {
      console.error('Signup error:', error.message);
      res.status(500).json({
        success: false,
        message: 'Failed to register user'
      });
    }
  }
);

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user and return JWT token
 * @access  Public
 * @body    { email: string, password: string }
 */
router.post(
  '/login',
  [
    body('email')
      .trim()
      .notEmpty().withMessage('Email is required')
      .isEmail().withMessage('Invalid email format'),
    body('password')
      .notEmpty().withMessage('Password is required')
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

      const { email, password } = req.body;

      // Find user by email
      const user = await dbGet(
        'SELECT id, email, name, password_hash, role, tier, is_active FROM users WHERE email = ?',
        [email.toLowerCase()]
      );

      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password'
        });
      }

      // Check if user is active
      if (!user.is_active) {
        return res.status(403).json({
          success: false,
          message: 'Account is inactive. Please contact support.'
        });
      }

      // Verify password
      const isPasswordValid = await verifyPassword(password, user.password_hash);
      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password'
        });
      }

      // Update last login
      await dbRun(
        'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?',
        [user.id]
      );

      // Generate JWT token
      const token = generateToken(user.id, user.email, user.role);

      res.status(200).json({
        success: true,
        message: 'Login successful',
        data: {
          userId: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          tier: user.tier,
          token
        }
      });
    } catch (error) {
      console.error('Login error:', error.message);
      res.status(500).json({
        success: false,
        message: 'Failed to login'
      });
    }
  }
);

/**
 * @route   GET /api/auth/me
 * @desc    Get current user profile
 * @access  Private (requires authentication)
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await dbGet(
      'SELECT id, email, name, role, tier, created_at, last_login FROM users WHERE id = ?',
      [req.user.userId]
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const stats = await dbGet(
      'SELECT total_debates, debates_won, total_points, average_score FROM user_stats WHERE user_id = ?',
      [req.user.userId]
    );

    res.status(200).json({
      success: true,
      data: {
        ...user,
        stats: stats || { total_debates: 0, debates_won: 0, total_points: 0, average_score: 0 }
      }
    });
  } catch (error) {
    console.error('Get profile error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user profile'
    });
  }
});

/**
 * @route   PUT /api/auth/password
 * @desc    Change user password
 * @access  Private (requires authentication)
 */
router.put(
  '/password',
  authenticateToken,
  [
    body('oldPassword')
      .notEmpty().withMessage('Current password is required'),
    body('newPassword')
      .notEmpty().withMessage('New password is required')
      .custom(password => {
        const error = getPasswordError(password);
        if (error) throw new Error(error);
        return true;
      })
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

      const { oldPassword, newPassword } = req.body;

      // Get user
      const user = await dbGet(
        'SELECT password_hash FROM users WHERE id = ?',
        [req.user.userId]
      );

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Verify old password
      const isPasswordValid = await verifyPassword(oldPassword, user.password_hash);
      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: 'Current password is incorrect'
        });
      }

      // Hash new password
      const newPasswordHash = await hashPassword(newPassword);

      // Update password
      await dbRun(
        'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [newPasswordHash, req.user.userId]
      );

      res.status(200).json({
        success: true,
        message: 'Password changed successfully'
      });
    } catch (error) {
      console.error('Change password error:', error.message);
      res.status(500).json({
        success: false,
        message: 'Failed to change password'
      });
    }
  }
);

/**
 * @route   POST /api/auth/verify-token
 * @desc    Verify if a JWT token is valid
 * @access  Public
 */
router.post('/verify-token', (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Token is required'
      });
    }

    const decoded = verifyToken(token);
    res.status(200).json({
      success: true,
      data: decoded
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: error.message
    });
  }
});

export default router;
