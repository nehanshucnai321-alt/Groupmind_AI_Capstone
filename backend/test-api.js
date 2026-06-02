const API_BASE = 'http://localhost:5001/api';
const TEST_USER = {
  name: 'API Test User',
  email: 'apitest@example.com',
  password: 'Test1234!'
};

const log = (message) => console.log(`[test-api] ${message}`);

const requestJson = async (url, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`Invalid JSON response from ${url}: ${text}`);
  }

  if (!response.ok) {
    const message = data?.message || response.statusText;
    throw new Error(`${response.status} ${message}`);
  }

  return data;
};

const login = async () => {
  log(`Logging in as ${TEST_USER.email}`);
  const data = await requestJson(`${API_BASE}/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email: TEST_USER.email, password: TEST_USER.password }),
  });
  return data.data.token;
};

const signup = async () => {
  log(`Signing up test user ${TEST_USER.email}`);
  const data = await requestJson(`${API_BASE}/auth/signup`, {
    method: 'POST',
    body: JSON.stringify(TEST_USER),
  });
  return data.data.token;
};

const createSampleDebate = async (token) => {
  log('Creating a sample debate');
  const body = {
    title: 'API Test Debate Room',
    description: 'This debate was created by the simple backend API test script.',
    durationMinutes: 5,
  };
  const data = await requestJson(`${API_BASE}/debates`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return data.data;
};

const fetchDebate = async (token, debateId) => {
  log(`Fetching debate ${debateId}`);
  const data = await requestJson(`${API_BASE}/debates/${debateId}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.data;
};

const main = async () => {
  try {
    let token;
    try {
      token = await login();
    } catch (loginErr) {
      log(`Login failed: ${loginErr.message}`);
      log('Attempting signup for the test user...');
      token = await signup();
    }

    log('Authenticated successfully.');
    const debate = await createSampleDebate(token);
    log(`Debate created: ${debate.id}`);

    const fetched = await fetchDebate(token, debate.id);
    log('Fetched debate successfully:');
    console.log(JSON.stringify(fetched, null, 2));
    log('API test completed successfully.');
  } catch (error) {
    console.error('[test-api] ERROR:', error.message || error);
    process.exit(1);
  }
};

main();
