/**
 * GroupMind Authentication Service
 * Handles user authentication with the secure backend API
 * All credentials are sent securely with JWT tokens
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

interface User {
  userId: number;
  email: string;
  name: string;
  role: string;
  tier: string;
  token?: string;
}

/**
 * Store authentication token securely
 * In production, use httpOnly cookies for better security
 */
const setAuthToken = (token: string) => {
  localStorage.setItem('authToken', token);
};

export const getAuthToken = (): string | null => {
  return localStorage.getItem('authToken');
};

const removeAuthToken = () => {
  localStorage.removeItem('authToken');
};

/**
 * Store current user info
 */
const setCurrentUser = (user: User) => {
  // Remove token from storage before saving (it's in authToken)
  const { token, ...userWithoutToken } = user;
  localStorage.setItem('currentUser', JSON.stringify(userWithoutToken));
};

export const getCurrentUser = (): User | null => {
  const userStr = localStorage.getItem('currentUser');
  if (!userStr) return null;
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
};

const removeCurrentUser = () => {
  localStorage.removeItem('currentUser');
};

/**
 * Register a new user
 * @param name - User's full name
 * @param email - User's email address
 * @param password - User's password (min 8 chars, 1 upper, 1 lower, 1 number)
 * @throws Error if registration fails
 */
export const signupUser = async (name: string, email: string, password: string) => {
  try {
    // Validate password locally first
    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters long');
    }
    if (!/[A-Z]/.test(password)) {
      throw new Error('Password must contain at least one uppercase letter');
    }
    if (!/[a-z]/.test(password)) {
      throw new Error('Password must contain at least one lowercase letter');
    }
    if (!/[0-9]/.test(password)) {
      throw new Error('Password must contain at least one number');
    }

    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name, email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Signup failed');
    }

    if (data.data.token) {
      setAuthToken(data.data.token);
      setCurrentUser(data.data);
    }

    return data.data;
  } catch (error) {
    console.error('Signup error:', error);
    throw error;
  }
};

/**
 * Login user with email and password
 * Returns user data and JWT token
 */
export const loginUser = async (email: string, password: string) => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Login failed');
    }

    if (data.data.token) {
      setAuthToken(data.data.token);
      setCurrentUser(data.data);
    }

    return data.data;
  } catch (error) {
    console.error('Login error:', error);
    throw error;
  }
};

/**
 * Logout user
 * Clear all authentication data
 */
export const logoutUser = () => {
  removeAuthToken();
  removeCurrentUser();
};

/**
 * Get current authenticated user profile
 * Requires valid JWT token
 */
export const getUserProfile = async (): Promise<User | null> => {
  try {
    const token = getAuthToken();
    if (!token) return null;

    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      if (response.status === 401) {
        // Token expired or invalid
        removeAuthToken();
        removeCurrentUser();
        return null;
      }
      throw new Error('Failed to fetch profile');
    }

    const data = await response.json();
    if (data.success) {
      setCurrentUser(data.data);
      return data.data;
    }
    return null;
  } catch (error) {
    console.error('Get profile error:', error);
    return null;
  }
};

/**
 * Change user password
 * Requires valid JWT token and current password
 */
export const changePassword = async (
  oldPassword: string,
  newPassword: string
): Promise<boolean> => {
  try {
    const token = getAuthToken();
    if (!token) {
      throw new Error('Not authenticated');
    }

    const response = await fetch(`${API_BASE_URL}/auth/password`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ oldPassword, newPassword })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to change password');
    }

    return data.success;
  } catch (error) {
    console.error('Change password error:', error);
    throw error;
  }
};

/**
 * Verify if JWT token is valid
 * Used to validate token on app startup
 */
export const verifyToken = async (token: string): Promise<boolean> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/verify-token`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    return response.ok;
  } catch (error) {
    console.error('Token verification error:', error);
    return false;
  }
};

/**
 * Get authorization header for API requests
 * Include JWT token in Authorization header
 */
export const getAuthHeader = (): { [key: string]: string } => {
  const token = getAuthToken();
  if (!token) {
    return {};
  }
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
};

/**
 * Restore session from stored token and user data
 * Call this on app startup to restore authenticated session
 */
export const restoreSession = async (): Promise<boolean> => {
  try {
    const token = getAuthToken();
    const currentUser = getCurrentUser();

    if (!token || !currentUser) {
      return false;
    }

    // Verify token is still valid
    const isValid = await verifyToken(token);
    if (!isValid) {
      logoutUser();
      return false;
    }

    return true;
  } catch (error) {
    console.error('Restore session error:', error);
    logoutUser();
    return false;
  }
};

