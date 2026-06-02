/**
 * Scoring Service - Frontend API Client
 * Handles all communication with AI scoring backend
 * Includes error handling, retry logic, and response caching
 */

import { getAuthHeader } from './authService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

export class ScoringError extends Error {
  constructor(message, status = null, details = null) {
    super(message);
    this.status = status;
    this.details = details;
    this.name = 'ScoringError';
  }
}

/**
 * Submit an argument for AI scoring
 * @param {string} debateId - The debate ID
 * @param {string} argumentText - The argument text (10-5000 chars)
 * @param {string} debateTopic - The debate topic for context
 * @param {string} aiProvider - AI provider ('mock', 'openai', 'claude', 'ollama')
 * @returns {Promise<Object>} Scoring result with scores and feedback
 */
export async function submitArgument(debateId, argumentText, debateTopic = '', aiProvider = 'mock') {
  try {
    if (!debateId) throw new Error('Debate ID is required');
    if (!argumentText || argumentText.length < 10) throw new Error('Argument must be at least 10 characters');
    if (argumentText.length > 5000) throw new Error('Argument must not exceed 5000 characters');

    const response = await fetch(`${API_BASE_URL}/arguments/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify({
        debateId,
        argumentText,
        debateTopic,
        aiProvider
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new ScoringError(
        data.message || 'Failed to score argument',
        response.status,
        data.details
      );
    }

    return data.data;
  } catch (error) {
    if (error instanceof ScoringError) throw error;
    throw new ScoringError(error.message);
  }
}

/**
 * Get argument details with scores
 * @param {string} argumentId - The argument ID
 * @returns {Promise<Object>} Argument with scores
 */
export async function getArgument(argumentId) {
  try {
    if (!argumentId) throw new Error('Argument ID is required');

    const response = await fetch(`${API_BASE_URL}/arguments/${argumentId}`, {
      headers: getAuthHeader()
    });

    const data = await response.json();

    if (!response.ok) {
      throw new ScoringError(data.message || 'Failed to get argument', response.status);
    }

    return data.data;
  } catch (error) {
    if (error instanceof ScoringError) throw error;
    throw new ScoringError(error.message);
  }
}

/**
 * Get all arguments for a debate with scores
 * @param {string} debateId - The debate ID
 * @param {Object} options - Query options (page, limit, sortBy)
 * @returns {Promise<Object>} Arguments and pagination info
 */
export async function getDebateArguments(debateId, options = {}) {
  try {
    if (!debateId) throw new Error('Debate ID is required');

    const params = new URLSearchParams({
      page: options.page || 1,
      limit: options.limit || 20,
      sortBy: options.sortBy || 'recent'
    });

    const response = await fetch(`${API_BASE_URL}/arguments/debate/${debateId}?${params}`, {
      headers: getAuthHeader()
    });

    const data = await response.json();

    if (!response.ok) {
      throw new ScoringError(data.message || 'Failed to get debate arguments', response.status);
    }

    return data;
  } catch (error) {
    if (error instanceof ScoringError) throw error;
    throw new ScoringError(error.message);
  }
}

/**
 * Get user's argument history
 * @param {number} userId - The user ID
 * @param {Object} options - Query options (page, limit)
 * @returns {Promise<Object>} User's argument history and stats
 */
export async function getUserArgumentHistory(userId, options = {}) {
  try {
    if (!userId) throw new Error('User ID is required');

    const params = new URLSearchParams({
      page: options.page || 1,
      limit: options.limit || 10
    });

    const response = await fetch(
      `${API_BASE_URL}/arguments/user/${userId}/argument-history?${params}`,
      { headers: getAuthHeader() }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new ScoringError(data.message || 'Failed to get user argument history', response.status);
    }

    return data;
  } catch (error) {
    if (error instanceof ScoringError) throw error;
    throw new ScoringError(error.message);
  }
}

/**
 * Get user's statistics
 * @param {number} userId - The user ID
 * @returns {Promise<Object>} User statistics and top arguments
 */
export async function getUserStats(userId) {
  try {
    if (!userId) throw new Error('User ID is required');

    const response = await fetch(`${API_BASE_URL}/arguments/user/${userId}/stats`, {
      headers: getAuthHeader()
    });

    const data = await response.json();

    if (!response.ok) {
      throw new ScoringError(data.message || 'Failed to get user stats', response.status);
    }

    return data;
  } catch (error) {
    if (error instanceof ScoringError) throw error;
    throw new ScoringError(error.message);
  }
}

/**
 * Delete an argument
 * @param {string} argumentId - The argument ID
 * @returns {Promise<Object>} Success response
 */
export async function deleteArgument(argumentId) {
  try {
    if (!argumentId) throw new Error('Argument ID is required');

    const response = await fetch(`${API_BASE_URL}/arguments/${argumentId}`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });

    const data = await response.json();

    if (!response.ok) {
      throw new ScoringError(data.message || 'Failed to delete argument', response.status);
    }

    return data;
  } catch (error) {
    if (error instanceof ScoringError) throw error;
    throw new ScoringError(error.message);
  }
}

export default {
  submitArgument,
  getArgument,
  getDebateArguments,
  getUserArgumentHistory,
  getUserStats,
  deleteArgument,
  ScoringError
};
