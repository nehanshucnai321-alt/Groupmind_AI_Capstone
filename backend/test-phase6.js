#!/usr/bin/env node

/**
 * Phase 6 Testing Script
 * 
 * Tests the complete AI scoring flow:
 * 1. User authentication
 * 2. Debate creation
 * 3. Argument submission
 * 4. Score retrieval
 * 5. User statistics
 * 
 * Run: node test-phase6.js
 */

import http from 'http';
import jwt from 'jsonwebtoken';

const BASE_URL = 'http://localhost:5001';
const API_BASE = 'http://localhost:5001/api';
const JWT_SECRET = 'dev-secret-key-change-in-production';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[36m',
  bold: '\x1b[1m'
};

// Test results
let testResults = {
  passed: 0,
  failed: 0,
  skipped: 0
};

// Utility function for HTTP requests
async function makeRequest(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${API_BASE}${path}`);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` })
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          resolve({ status: res.statusCode, data: response, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, data: null, raw: data, headers: res.headers });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// Create JWT token
function createToken(userId, email) {
  return jwt.sign(
    { userId, email, role: 'user' },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

// Test logging
function logTest(name, passed, message = '') {
  const icon = passed ? '✅' : '❌';
  const status = passed ? colors.green : colors.red;
  console.log(`${icon} ${status}${name}${colors.reset}`);
  if (message) console.log(`   ${colors.blue}${message}${colors.reset}`);
  if (passed) testResults.passed++;
  else testResults.failed++;
}

function logSection(title) {
  console.log(`\n${colors.bold}${colors.yellow}🧪 ${title}${colors.reset}\n`);
}

function logSummary() {
  console.log(`\n${colors.bold}📊 Test Summary${colors.reset}`);
  console.log(`${colors.green}✅ Passed: ${testResults.passed}${colors.reset}`);
  console.log(`${colors.red}❌ Failed: ${testResults.failed}${colors.reset}`);
  console.log(`${colors.yellow}⏭️  Skipped: ${testResults.skipped}${colors.reset}`);
  const total = testResults.passed + testResults.failed;
  const percentage = total > 0 ? Math.round((testResults.passed / total) * 100) : 0;
  console.log(`\n${colors.bold}Success Rate: ${percentage}%${colors.reset}\n`);
}

// Main test suite
async function runTests() {
  console.log(`${colors.bold}${colors.blue}
╔════════════════════════════════════════╗
║ GroupMind AI Scoring - Phase 6 Tests    ║
║ API: ${BASE_URL.padEnd(25)}║
╚════════════════════════════════════════╝
${colors.reset}`);

  try {
    // Test 1: Server Health Check
    logSection('Server Health Check');
    try {
      const healthResponse = await makeRequest('GET', '/');
      if (healthResponse.status === 404 || healthResponse.status === 200) {
        logTest('Server is running', true);
      } else {
        logTest('Server is running', false);
      }
    } catch (e) {
      logTest('Server is running', false, 'Cannot connect to server');
      console.log(`${colors.red}⚠️  Please ensure backend is running: npm start${colors.reset}\n`);
      return;
    }

    // Test 2: Authentication
    logSection('Authentication Tests');
    
    let authToken;
    try {
      const loginResponse = await makeRequest('POST', '/auth/login', {
        email: 'user1@example.com',
        password: 'Password123'
      });
      
      if (loginResponse.status === 200 && loginResponse.data.data.token) {
        authToken = loginResponse.data.data.token;
        logTest('User login successful', true);
      } else {
        logTest('User login successful', false, `Status: ${loginResponse.status}`);
      }
    } catch (e) {
      logTest('User login successful', false, e.message);
    }

    if (!authToken) {
      console.log(`${colors.yellow}⚠️  Skipping argument submission tests (no auth token)${colors.reset}`);
      return;
    }

    // Test 3: Debate Creation
    logSection('Debate Tests');
    
    let debateId;
    try {
      // Get existing debates first
      const debatesResponse = await makeRequest('GET', '/debates', null, authToken);
      
      if (debatesResponse.status === 200) {
        logTest('Fetch debates list', true);
        
        // Use first debate if available
        if (debatesResponse.data.data && debatesResponse.data.data.length > 0) {
          debateId = debatesResponse.data.data[0].id;
          logTest('Found existing debate', true, `ID: ${debateId}`);
        } else {
          console.log(`${colors.yellow}   No debates found. Create one first via UI.${colors.reset}`);
        }
      } else {
        logTest('Fetch debates list', false, `Status: ${debatesResponse.status}`);
      }
    } catch (e) {
      logTest('Fetch debates list', false, e.message);
    }

    // Test 4: Argument Submission
    logSection('Argument Submission Tests');
    
    if (debateId) {
      try {
        const submitResponse = await makeRequest('POST', '/arguments/submit', {
          debateId: debateId,
          argumentText: 'This is a comprehensive test argument that demonstrates logical reasoning and evidence-based claims. It includes multiple sentences to meet the minimum length requirement and showcase the AI scoring system.',
          debateTopic: 'Test Topic',
          aiProvider: 'mock'
        }, authToken);

        if (submitResponse.status === 201 && submitResponse.data.data) {
          logTest('Submit argument for scoring', true, `Score: ${submitResponse.data.data.scores.overall_score}/100`);
          
          // Log score breakdown
          const scores = submitResponse.data.data.scores;
          console.log(`   ${colors.blue}Logic: ${scores.logic_score}/100${colors.reset}`);
          console.log(`   ${colors.blue}Evidence: ${scores.evidence_score}/100${colors.reset}`);
          console.log(`   ${colors.blue}Tone: ${scores.tone_score}/100${colors.reset}`);
          console.log(`   ${colors.blue}Persuasiveness: ${scores.persuasiveness_score}/100${colors.reset}`);
        } else {
          logTest('Submit argument for scoring', false, `Status: ${submitResponse.status}`);
        }
      } catch (e) {
        logTest('Submit argument for scoring', false, e.message);
      }
    } else {
      testResults.skipped++;
      console.log(`${colors.yellow}⏭️  Skipped: Argument submission (no debate available)${colors.reset}`);
    }

    // Test 5: Get Debate Arguments
    logSection('Argument Retrieval Tests');
    
    if (debateId) {
      try {
        const getArgsResponse = await makeRequest(
          'GET', 
          `/arguments/debate/${debateId}?page=1&limit=5`,
          null,
          authToken
        );

        if (getArgsResponse.status === 200 && getArgsResponse.data.data) {
          logTest('Fetch debate arguments', true, `Found: ${getArgsResponse.data.data.length} arguments`);
          
          if (getArgsResponse.data.pagination) {
            console.log(`   ${colors.blue}Total: ${getArgsResponse.data.pagination.total}${colors.reset}`);
            console.log(`   ${colors.blue}Pages: ${getArgsResponse.data.pagination.pages}${colors.reset}`);
          }
        } else {
          logTest('Fetch debate arguments', false, `Status: ${getArgsResponse.status}`);
        }
      } catch (e) {
        logTest('Fetch debate arguments', false, e.message);
      }
    } else {
      testResults.skipped++;
      console.log(`${colors.yellow}⏭️  Skipped: Argument retrieval (no debate available)${colors.reset}`);
    }

    // Test 6: User Statistics
    logSection('User Statistics Tests');
    
    try {
      const statsResponse = await makeRequest('GET', '/arguments/user/1/stats', null, authToken);

      if (statsResponse.status === 200 && statsResponse.data) {
        logTest('Fetch user statistics', true);
        
        const stats = statsResponse.data.stats;
        if (stats) {
          console.log(`   ${colors.blue}Total Arguments: ${stats.total_debates || 0}${colors.reset}`);
          console.log(`   ${colors.blue}Average Score: ${stats.average_score || 0}/100${colors.reset}`);
          console.log(`   ${colors.blue}Total Points: ${stats.total_points || 0}${colors.reset}`);
        }

        if (statsResponse.data.topArguments && statsResponse.data.topArguments.length > 0) {
          console.log(`   ${colors.blue}Top Arguments: ${statsResponse.data.topArguments.length}${colors.reset}`);
        }
      } else {
        logTest('Fetch user statistics', false, `Status: ${statsResponse.status}`);
      }
    } catch (e) {
      logTest('Fetch user statistics', false, e.message);
    }

    // Test 7: User Argument History
    logSection('Argument History Tests');
    
    try {
      const historyResponse = await makeRequest(
        'GET',
        '/arguments/user/1/argument-history?page=1&limit=5',
        null,
        authToken
      );

      if (historyResponse.status === 200) {
        logTest('Fetch user argument history', true, `Found: ${historyResponse.data.arguments.length} arguments`);
      } else {
        logTest('Fetch user argument history', false, `Status: ${historyResponse.status}`);
      }
    } catch (e) {
      logTest('Fetch user argument history', false, e.message);
    }

    // Test 8: Error Handling
    logSection('Error Handling Tests');
    
    try {
      const invalidResponse = await makeRequest('POST', '/arguments/submit', {
        debateId: 'invalid_debate',
        argumentText: 'short',
        aiProvider: 'mock'
      }, authToken);

      if (invalidResponse.status === 400 || invalidResponse.status === 404) {
        logTest('Proper error handling for invalid input', true);
      } else {
        logTest('Proper error handling for invalid input', false, `Status: ${invalidResponse.status}`);
      }
    } catch (e) {
      logTest('Proper error handling for invalid input', false, e.message);
    }

  } catch (error) {
    console.error(`${colors.red}Test suite error:${colors.reset}`, error);
  }

  // Print summary
  logSummary();
}

// Run tests
runTests().catch(console.error);
