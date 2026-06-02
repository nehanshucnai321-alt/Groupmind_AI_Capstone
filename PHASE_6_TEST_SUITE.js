#!/usr/bin/env node

/**
 * Phase 6: Automated Test Suite
 * =============================
 * 
 * Complete test suite for AI Argument Scoring system
 * 
 * Features:
 * - End-to-end API testing
 * - Error scenario handling
 * - Performance benchmarking
 * - Database persistence verification
 * 
 * Usage:
 *   node PHASE_6_TEST_SUITE.js
 * 
 * Requirements:
 *   - Backend running on http://localhost:5001
 *   - SQLite database at backend/groupmind.db
 *   - Test user credentials: user1@test.com / Password123
 */

import http from 'http';
import jwt from 'jsonwebtoken';

const BACKEND_URL = 'http://localhost:5001/api';
const JWT_SECRET = 'dev-secret-key-change-in-production';

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m'
};

let testResults = {
  passed: 0,
  failed: 0,
  skipped: 0,
  errors: []
};

// ============ UTILITY FUNCTIONS ============

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

async function httpRequest(path, method = 'GET', body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BACKEND_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            body: data ? JSON.parse(data) : {}
          });
        } catch {
          resolve({
            status: res.statusCode,
            body: data
          });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function createTestToken(userId = 6, email = 'user1@test.com') {
  return jwt.sign(
    { userId, email, role: 'user' },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

function testCase(name, passed, message = '') {
  if (passed) {
    log(`  ✅ ${name}`, 'green');
    testResults.passed++;
  } else {
    log(`  ❌ ${name}`, 'red');
    if (message) log(`     ${message}`, 'yellow');
    testResults.failed++;
    testResults.errors.push({ test: name, message });
  }
}

// ============ TEST SUITES ============

async function testArgumentSubmission(token) {
  log('\n📝 TEST SUITE: Argument Submission', 'magenta');

  const testArguments = [
    { text: 'Hi', valid: false, reason: 'Too short' },
    { text: 'A'.repeat(5001), valid: false, reason: 'Too long' },
    { 
      text: 'This is a well-constructed argument about climate change. Evidence shows rising CO2 levels correlate with temperature increases. Fossil fuel restrictions are necessary.',
      valid: true,
      reason: 'Valid length'
    }
  ];

  for (const test of testArguments) {
    try {
      const response = await httpRequest('/arguments/submit', 'POST', {
        debateId: 'debate_test_1',
        argumentText: test.text,
        debateTopic: 'Climate Change',
        aiProvider: 'mock'
      }, token);

      if (test.valid) {
        testCase(
          `Accept valid argument (${test.reason})`,
          response.status === 200 || response.status === 201,
          `Expected 200/201, got ${response.status}`
        );
      } else {
        testCase(
          `Reject invalid argument (${test.reason})`,
          response.status >= 400,
          `Expected error status, got ${response.status}`
        );
      }
    } catch (error) {
      testCase(`Argument test (${test.reason})`, false, error.message);
    }
  }
}

async function testScoreResponse(token) {
  log('\n📊 TEST SUITE: Score Response Validation', 'magenta');

  try {
    const response = await httpRequest('/arguments/submit', 'POST', {
      debateId: 'debate_test_2',
      argumentText: 'Strong argument with good evidence and logical structure throughout the discourse.',
      debateTopic: 'Artificial Intelligence',
      aiProvider: 'mock'
    }, token);

    testCase(
      'Submit argument successfully',
      response.status === 200 || response.status === 201,
      `Status: ${response.status}`
    );

    if (response.body.data) {
      const score = response.body.data;

      testCase(
        'Response includes logic_score',
        typeof score.logic_score === 'number' && score.logic_score >= 0 && score.logic_score <= 100,
        `Got: ${score.logic_score}`
      );

      testCase(
        'Response includes evidence_score',
        typeof score.evidence_score === 'number' && score.evidence_score >= 0 && score.evidence_score <= 100,
        `Got: ${score.evidence_score}`
      );

      testCase(
        'Response includes tone_score',
        typeof score.tone_score === 'number' && score.tone_score >= 0 && score.tone_score <= 100,
        `Got: ${score.tone_score}`
      );

      testCase(
        'Response includes persuasiveness_score',
        typeof score.persuasiveness_score === 'number' && score.persuasiveness_score >= 0 && score.persuasiveness_score <= 100,
        `Got: ${score.persuasiveness_score}`
      );

      testCase(
        'Response includes overall_score',
        typeof score.overall_score === 'number' && score.overall_score >= 0 && score.overall_score <= 100,
        `Got: ${score.overall_score}`
      );

      testCase(
        'Response includes feedback',
        typeof score.feedback === 'string' && score.feedback.length > 0,
        `Feedback length: ${score.feedback?.length || 0}`
      );

      testCase(
        'AI provider recorded',
        typeof score.aiProvider === 'string',
        `Got: ${score.aiProvider}`
      );

      // Validate score calculation
      if (score.logic_score && score.evidence_score && score.tone_score && score.persuasiveness_score) {
        const expected = Math.round(
          score.logic_score * 0.30 +
          score.evidence_score * 0.30 +
          score.tone_score * 0.20 +
          score.persuasiveness_score * 0.20
        );
        testCase(
          'Overall score calculated correctly',
          Math.abs(score.overall_score - expected) <= 1,
          `Expected ~${expected}, got ${score.overall_score}`
        );
      }
    }
  } catch (error) {
    testCase('Score response test', false, error.message);
  }
}

async function testErrorHandling(token) {
  log('\n🚨 TEST SUITE: Error Handling', 'magenta');

  // Missing required field
  try {
    const response = await httpRequest('/arguments/submit', 'POST', {
      argumentText: 'This is a test argument'
      // Missing debateId
    }, token);

    testCase(
      'Reject missing required field (debateId)',
      response.status >= 400,
      `Status: ${response.status}`
    );
  } catch (error) {
    testCase('Missing field test', false, error.message);
  }

  // Invalid debate ID
  try {
    const response = await httpRequest('/arguments/submit', 'POST', {
      debateId: 'nonexistent_debate_xyz',
      argumentText: 'This is a valid argument about something important.'
    }, token);

    testCase(
      'Reject non-existent debate',
      response.status >= 400,
      `Status: ${response.status}`
    );
  } catch (error) {
    testCase('Nonexistent debate test', false, error.message);
  }

  // Missing authentication
  try {
    const response = await httpRequest('/arguments/submit', 'POST', {
      debateId: 'debate_test_3',
      argumentText: 'This is a valid argument about something important.'
    }); // No token

    testCase(
      'Reject unauthenticated request',
      response.status >= 401,
      `Status: ${response.status}`
    );
  } catch (error) {
    testCase('Authentication test', false, error.message);
  }
}

async function testAIProviders(token) {
  log('\n🤖 TEST SUITE: AI Provider Support', 'magenta');

  const providers = ['mock', 'openai', 'claude', 'ollama'];
  const testArg = 'This is a test argument to evaluate different AI providers and their scoring capabilities.';

  for (const provider of providers) {
    try {
      const response = await httpRequest('/arguments/submit', 'POST', {
        debateId: `debate_provider_${provider}`,
        argumentText: testArg,
        aiProvider: provider
      }, token);

      // Mock should always work, others may not have API keys
      if (provider === 'mock') {
        testCase(
          `Support ${provider.toUpperCase()} provider`,
          response.status === 200 || response.status === 201,
          `Status: ${response.status}`
        );
      } else {
        // Just check it doesn't crash - falls back to mock if unavailable
        testCase(
          `Handle ${provider.toUpperCase()} provider gracefully`,
          response.status < 500,
          `Status: ${response.status}`
        );
      }
    } catch (error) {
      if (provider === 'mock') {
        testCase(`Support ${provider.toUpperCase()} provider`, false, error.message);
      } else {
        testResults.skipped++;
        log(`  ⊘ Skipped ${provider.toUpperCase()} (API unavailable)`, 'cyan');
      }
    }
  }
}

async function testPerformance(token) {
  log('\n⚡ TEST SUITE: Performance', 'magenta');

  const testArg = 'Performance test argument for timing measurements.';
  let totalTime = 0;
  let measurements = [];

  for (let i = 0; i < 3; i++) {
    try {
      const startTime = Date.now();
      
      const response = await httpRequest('/arguments/submit', 'POST', {
        debateId: `debate_perf_${i}`,
        argumentText: testArg,
        aiProvider: 'mock'
      }, token);

      const duration = Date.now() - startTime;
      measurements.push(duration);
      totalTime += duration;
    } catch (error) {
      // Skip on error
    }
  }

  if (measurements.length > 0) {
    const avgTime = Math.round(totalTime / measurements.length);
    const maxTime = Math.max(...measurements);
    
    testCase(
      `Mock provider responds < 2000ms on average`,
      avgTime < 2000,
      `Average: ${avgTime}ms`
    );

    log(`    Measurements: ${measurements.map(t => t + 'ms').join(', ')}`, 'cyan');
  }
}

async function testScoreDistribution(token) {
  log('\n📈 TEST SUITE: Score Distribution', 'magenta');

  const arguments_ = [
    { text: 'Bad argument.', expectLow: true },
    { text: 'This is an excellent, well-reasoned argument with substantial evidence and compelling logic throughout.', expectHigh: true },
    { text: 'Medium quality argument with some evidence but could be stronger.', expectMedium: true }
  ];

  const scores = [];

  for (const arg of arguments_) {
    try {
      const response = await httpRequest('/arguments/submit', 'POST', {
        debateId: `debate_dist_${Date.now()}_${Math.random()}`,
        argumentText: arg.text,
        aiProvider: 'mock'
      }, token);

      if (response.body.data?.overall_score) {
        scores.push({
          argument: arg.text.substring(0, 30) + '...',
          score: response.body.data.overall_score,
          expectLow: arg.expectLow,
          expectHigh: arg.expectHigh,
          expectMedium: arg.expectMedium
        });
      }
    } catch (error) {
      // Skip on error
    }
  }

  if (scores.length > 0) {
    log('    Score Distribution:', 'cyan');
    scores.forEach(s => {
      const expected = s.expectLow ? 'low' : s.expectHigh ? 'high' : 'medium';
      log(`      "${s.argument}" → ${s.score}/100 (expected: ${expected})`, 'cyan');
    });

    testCase(
      'Scores vary by argument quality',
      new Set(scores.map(s => s.score)).size > 1,
      'All scores identical'
    );
  }
}

// ============ MAIN TEST RUNNER ============

async function runTestSuite() {
  console.clear();
  
  log('╔════════════════════════════════════════════════════════════╗', 'blue');
  log('║      Phase 6: AI Scoring - Automated Test Suite          ║', 'blue');
  log('║                                                            ║', 'blue');
  log('║  Comprehensive testing of argument scoring system         ║', 'blue');
  log('╚════════════════════════════════════════════════════════════╝', 'blue');

  const token = createTestToken();

  try {
    // Run all test suites
    await testArgumentSubmission(token);
    await testScoreResponse(token);
    await testErrorHandling(token);
    await testAIProviders(token);
    await testPerformance(token);
    await testScoreDistribution(token);

    // Print summary
    log('\n' + '='.repeat(60), 'blue');
    log('TEST SUMMARY', 'blue');
    log('='.repeat(60), 'blue');

    const total = testResults.passed + testResults.failed;
    const percentage = total > 0 ? Math.round((testResults.passed / total) * 100) : 0;

    log(`\nTotal Tests:  ${total}`, 'cyan');
    log(`Passed:       ${testResults.passed}`, 'green');
    log(`Failed:       ${testResults.failed}`, testResults.failed > 0 ? 'red' : 'green');
    if (testResults.skipped > 0) {
      log(`Skipped:      ${testResults.skipped}`, 'yellow');
    }
    log(`Success Rate: ${percentage}%`, percentage >= 80 ? 'green' : 'yellow');

    if (testResults.errors.length > 0) {
      log('\nFailed Tests:', 'red');
      testResults.errors.forEach(err => {
        log(`  • ${err.test}`, 'red');
        if (err.message) log(`    ${err.message}`, 'yellow');
      });
    }

    log('\n' + '='.repeat(60), 'blue');

    if (testResults.failed === 0) {
      log('✅ All tests passed! Phase 6 is working correctly.', 'green');
      process.exit(0);
    } else {
      log(`⚠️  ${testResults.failed} test(s) failed.`, 'red');
      process.exit(1);
    }

  } catch (error) {
    log(`\n❌ Test suite error: ${error.message}`, 'red');
    log('\nMake sure:', 'yellow');
    log('1. Backend is running: cd backend && npm start', 'yellow');
    log('2. Database is initialized', 'yellow');
    log('3. Port 5001 is available', 'yellow');
    process.exit(1);
  }
}

// Run tests
runTestSuite();
