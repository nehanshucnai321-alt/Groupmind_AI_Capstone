import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { dbGet } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

/**
 * Hash a password using bcrypt with salt rounds
 * @param {string} password - Plain text password
 * @returns {Promise<string>} - Hashed password
 */
export const hashPassword = async (password) => {
  const saltRounds = 10; // More rounds = more secure but slower
  return bcrypt.hash(password, saltRounds);
};

/**
 * Compare plain password with hashed password
 * @param {string} password - Plain text password
 * @param {string} passwordHash - Hashed password from database
 * @returns {Promise<boolean>} - Whether passwords match
 */
export const verifyPassword = async (password, passwordHash) => {
  return bcrypt.compare(password, passwordHash);
};

/**
 * Generate JWT token for user
 * @param {number} userId - User ID
 * @param {string} email - User email
 * @param {string} role - User role
 * @returns {string} - JWT token
 */
export const generateToken = (userId, email, role = 'user') => {
  return jwt.sign(
    { userId, email, role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

/**
 * Verify and decode JWT token
 * @param {string} token - JWT token
 * @returns {Object} - Decoded token payload
 * @throws {Error} - If token is invalid or expired
 */
export const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Token has expired');
    } else if (error.name === 'JsonWebTokenError') {
      throw new Error('Invalid token');
    }
    throw error;
  }
};

/**
 * Middleware to authenticate requests using JWT
 * Extracts token from Authorization header or cookies
 * Attaches user payload to req.user
 */
export const authenticateToken = async (req, res, next) => {
  try {
    // Get token from Authorization header: "Bearer <token>"
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Extract token after "Bearer "

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token required. Use Authorization: Bearer <token>'
      });
    }

    // Verify and decode token
    const decoded = verifyToken(token);

    // Attach user info to request object for use in route handlers
    req.user = decoded;
    next();
  } catch (error) {
    res.status(403).json({
      success: false,
      message: error.message || 'Invalid or expired token'
    });
  }
};

/**
 * Middleware to check if user has required role
 * Usage: router.post('/admin', requireRole('admin'), handler)
 */
export const requireRole = (allowedRoles = []) => {
  return async (req, res, next) => {
    // authenticateToken should run first to populate req.user
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: No user context'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Requires one of roles: ${allowedRoles.join(', ')}`
      });
    }

    next();
  };
};

/**
 * Middleware to require specific tier (free, premium)
 */
export const requireTier = (requiredTier = 'premium') => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: No user context'
      });
    }

    // Get user from database to check tier
    const user = await dbGet('SELECT tier FROM users WHERE id = ?', [req.user.userId]);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.tier !== requiredTier && requiredTier !== 'free') {
      return res.status(403).json({
        success: false,
        message: `This feature requires ${requiredTier} tier`
      });
    }

    next();
  };
};

/**
 * Validate email format
 */
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validate password strength
 * Requirements: At least 8 characters, 1 uppercase, 1 lowercase, 1 number
 */
export const isStrongPassword = (password) => {
  const requirements = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
  };

  return {
    isStrong: Object.values(requirements).every(req => req),
    requirements
  };
};

/**
 * Generate error message for weak password
 */
export const getPasswordError = (password) => {
  const validation = isStrongPassword(password);
  if (validation.isStrong) return null;

  const errors = [];
  if (!validation.requirements.length) errors.push('at least 8 characters');
  if (!validation.requirements.uppercase) errors.push('at least 1 uppercase letter');
  if (!validation.requirements.lowercase) errors.push('at least 1 lowercase letter');
  if (!validation.requirements.number) errors.push('at least 1 number');

  return `Password must contain ${errors.join(', ')}`;
};
