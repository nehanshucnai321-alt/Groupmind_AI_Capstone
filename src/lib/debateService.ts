import { getAuthHeader } from '@/lib/authService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

const fetchJson = async (url: string, options: RequestInit = {}) => {
  try {
    console.log(`Fetching: ${url}`);
    const response = await fetch(url, options);
    const data = await response.json();
    
    if (!response.ok) {
      let errorMessage = data.message || 'Request failed';
      // Include validation error details if available
      if (data.details && Array.isArray(data.details)) {
        const detailsText = data.details.map((d: any) => `${d.field}: ${d.message}`).join(', ');
        errorMessage = `${errorMessage} - ${detailsText}`;
        console.error('Validation errors:', data.details);
      }
      throw new ApiError(errorMessage, response.status);
    }
    
    return data;
  } catch (error: any) {
    // Re-throw ApiError instances
    if (error instanceof ApiError) {
      throw error;
    }
    // Network or parsing error
    console.error('Fetch error:', error);
    throw new Error(`Network error: ${error.message || 'Backend not responding'}`);
  }
};

export const fetchDebates = async () => {
  const headers = getAuthHeader();
  const data = await fetchJson(`${API_BASE_URL}/debates`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  });
  return data.data;
};

export const fetchDebate = async (debateId: string) => {
  const headers = getAuthHeader();
  const data = await fetchJson(`${API_BASE_URL}/debates/${debateId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  });
  return data.data;
};

export const createDebate = async (payload: {
  title: string;
  description: string;
  durationMinutes: number;
}) => {
  const headers = getAuthHeader();
  const data = await fetchJson(`${API_BASE_URL}/debates`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers
    },
    body: JSON.stringify(payload)
  });
  return data.data;
};

export const joinDebate = async (debateId: string, role: 'debater' | 'spectator') => {
  const headers = getAuthHeader();
  try {
    const data = await fetchJson(`${API_BASE_URL}/debates/${debateId}/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers
      },
      body: JSON.stringify({ role })
    });
    return data.data;
  } catch (error: any) {
    // If 409 (already a participant), fetch the debate and return it
    if (error?.status === 409 || error?.message?.includes('already')) {
      console.log('User already in debate, fetching current state...');
      return fetchDebate(debateId);
    }
    throw error;
  }
};

export const deleteDebate = async (debateId: string) => {
  const headers = getAuthHeader();
  const data = await fetchJson(`${API_BASE_URL}/debates/${debateId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  });
  return data.data;
};

// ========== LEADERBOARD FUNCTIONS ==========

export const fetchLeaderboard = async (timeframe: 'all' | 'week' | 'month' = 'all') => {
  const headers = getAuthHeader();
  const data = await fetchJson(`${API_BASE_URL}/debates/leaderboard/all`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  });
  
  return data.data || [];
};

// ========== USER HISTORY FUNCTIONS ==========

export const fetchUserArgumentHistory = async (userId: number, page: number = 1, limit: number = 20) => {
  const headers = getAuthHeader();
  
  const data = await fetchJson(`${API_BASE_URL}/arguments/user/${userId}/argument-history?page=${page}&limit=${limit}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  });
  
  return data.arguments || [];
};

export const fetchUserStats = async (userId: number) => {
  const headers = getAuthHeader();
  const data = await fetchJson(`${API_BASE_URL}/arguments/user/${userId}/stats`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  });
  
  return data.stats || {};
};

// ========== SUBMIT ARGUMENT FOR SCORING ==========

export const submitArgumentForScoring = async (payload: {
  debateId: string;
  argumentText: string;
  debateTopic?: string;
  aiProvider?: 'openai' | 'claude' | 'ollama' | 'mock';
}) => {
  const headers = getAuthHeader();
  const data = await fetchJson(`${API_BASE_URL}/arguments/submit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers
    },
    body: JSON.stringify(payload)
  });
  
  return data.data;
};

export const fetchArgumentScore = async (argumentId: string) => {
  const headers = getAuthHeader();
  const data = await fetchJson(`${API_BASE_URL}/arguments/${argumentId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  });
  
  return data.data;
};
