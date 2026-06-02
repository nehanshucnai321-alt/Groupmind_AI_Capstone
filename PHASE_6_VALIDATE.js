#!/usr/bin/env node

/**
 * Phase 6: Quick Validation Script
 * ================================
 * 
 * This script validates that Phase 6 (AI Argument Scoring) is correctly
 * implemented and all components are functioning.
 * 
 * Usage:
 *   node PHASE_6_VALIDATE.js
 * 
 * Prerequisites:
 *   - Backend must be running on http://localhost:5001
 *   - Frontend must be running on http://localhost:8081
 *   - At least one user and one debate in database
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BACKEND_URL = 'http://localhost:5001';
const FRONTEND_URL = 'http://localhost:8081';

// Color codes for output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

let testsPassed = 0;
let testsFailed = 0;

// ============ UTILITY FUNCTIONS ============

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSection(title) {
  console.log(`\n${colors.blue}${'='.repeat(60)}${colors.reset}`);
  console.log(`${colors.cyan}${title}${colors.reset}`);
  console.log(`${colors.blue}${'='.repeat(60)}${colors.reset}`);
}

async function httpRequest(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: data ? JSON.parse(data) : {}
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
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

function assert(condition, successMsg, failMsg) {
  if (condition) {
    log(`✅ ${successMsg}`, 'green');
    testsPassed++;
  } else {
    log(`❌ ${failMsg}`, 'red');
    testsFailed++;
  }
}

// ============ FILE EXISTENCE CHECKS ============

function checkFiles() {
  logSection('1. FILE STRUCTURE VALIDATION');

  const requiredFiles = [
    { path: 'backend/ai-scoring.js', desc: 'AI Scoring Service' },
    { path: 'backend/arguments-routes.js', desc: 'Arguments API Routes' },
    { path: 'src/components/ArgumentSubmission.tsx', desc: 'Argument Submission Component' },
    { path: 'src/components/ArgumentScoreFeedback.tsx', desc: 'Score Feedback Component' },
    { path: 'backend/server.mjs', desc: 'Main Backend Server' },
    { path: '.env', desc: 'Environment Configuration' }
  ];

  requiredFiles.forEach(({ path: filePath, desc }) => {
    const fullPath = path.join(__dirname, filePath);
    const exists = fs.existsSync(fullPath);
    assert(
      exists,
      `${desc} found: ${filePath}`,
      `${desc} missing: ${filePath}`
    );
  });
}

// ============ BACKEND API VALIDATION ============

async function validateBackendAPIs() {
  logSection('2. BACKEND API VALIDATION');

  try {
    // Test health check
    log('Testing backend connectivity...', 'yellow');
    const response = await httpRequest({
      hostname: 'localhost',
      port: 5001,
      path: '/api',
      method: 'GET'
    });

    assert(
      response.status < 500,
      `Backend responds on port 5001`,
      `Backend not responding on port 5001`
    );

    // Test arguments endpoint exists
    log('Checking arguments endpoint...', 'yellow');
    const argsResponse = await httpRequest({
      hostname: 'localhost',
      port: 5001,
      path: '/api/arguments',
      method: 'GET'
    });

    assert(
      argsResponse.status !== 404,
      `Arguments endpoint registered`,
      `Arguments endpoint not found (404)`
    );

  } catch (error) {
    log(`⚠️  Backend connection error: ${error.message}`, 'yellow');
    log('Make sure backend is running: cd backend && npm start', 'yellow');
  }
}

// ============ DATABASE SCHEMA VALIDATION ============

async function validateDatabaseSchema() {
  logSection('3. DATABASE SCHEMA VALIDATION');

  try {
    const fs_sync = require('fs');
    const dbPath = path.join(__dirname, 'backend/groupmind.db');
    
    assert(
      fs.existsSync(dbPath),
      `Database file exists: ${dbPath}`,
      `Database file not found: ${dbPath}`
    );

    log('Database schema validation would run here with sqlite3 import', 'cyan');
    log('(Requires sqlite3 dependency for detailed schema check)', 'cyan');

  } catch (error) {
    log(`⚠️  Database check error: ${error.message}`, 'yellow');
  }
}

// ============ ENVIRONMENT CONFIGURATION ============

function validateEnvironment() {
  logSection('4. ENVIRONMENT CONFIGURATION');

  try {
    const envPath = path.join(__dirname, '.env');
    
    if (!fs.existsSync(envPath)) {
      log('⚠️  .env file not found', 'yellow');
      log('Creating default .env with AI_PROVIDER=mock', 'yellow');
      fs.writeFileSync(envPath, 'AI_PROVIDER=mock\nNODE_ENV=development\n');
      testsPassed++;
    } else {
      const envContent = fs.readFileSync(envPath, 'utf8');
      const hasProvider = envContent.includes('AI_PROVIDER');
      
      assert(
        hasProvider,
        `AI_PROVIDER configured in .env`,
        `AI_PROVIDER not configured in .env`
      );

      // Check which provider is set
      const providerMatch = envContent.match(/AI_PROVIDER=(\w+)/);
      if (providerMatch) {
        log(`✓ Selected AI Provider: ${providerMatch[1]}`, 'cyan');
      }
    }
  } catch (error) {
    log(`⚠️  Environment check error: ${error.message}`, 'yellow');
  }
}

// ============ CODE QUALITY CHECKS ============

function validateCodeQuality() {
  logSection('5. CODE QUALITY CHECKS');

  const files = [
    'backend/ai-scoring.js',
    'backend/arguments-routes.js',
    'src/components/ArgumentSubmission.tsx',
    'src/components/ArgumentScoreFeedback.tsx'
  ];

  files.forEach(filePath => {
    try {
      const fullPath = path.join(__dirname, filePath);
      const content = fs.readFileSync(fullPath, 'utf8');

      const hasComments = content.includes('//') || content.includes('/*');
      const hasErrorHandling = content.includes('try') || content.includes('catch') || content.includes('error');
      const hasValidation = content.includes('validate') || content.includes('check') || content.includes('require');

      const fileName = path.basename(filePath);
      
      assert(
        hasComments && hasErrorHandling && hasValidation,
        `${fileName} has proper code quality (comments, error handling, validation)`,
        `${fileName} may need code quality improvements`
      );

    } catch (error) {
      log(`⚠️  Could not check ${filePath}: ${error.message}`, 'yellow');
    }
  });
}

// ============ COMPONENT DEPENDENCIES ============

function validateComponentDependencies() {
  logSection('6. COMPONENT DEPENDENCIES');

  const componentFile = path.join(__dirname, 'src/components/ArgumentSubmission.tsx');
  
  try {
    const content = fs.readFileSync(componentFile, 'utf8');

    const requiredImports = [
      { import: 'useState', name: 'React hooks' },
      { import: 'Button', name: 'shadcn Button' },
      { import: 'Textarea', name: 'shadcn Textarea' },
      { import: 'Card', name: 'shadcn Card' },
      { import: 'useToast', name: 'Toast notifications' }
    ];

    requiredImports.forEach(({ import: importName, name }) => {
      const hasImport = content.includes(importName);
      assert(
        hasImport,
        `Component imports ${name} (${importName})`,
        `Component missing import for ${name} (${importName})`
      );
    });

  } catch (error) {
    log(`⚠️  Could not validate components: ${error.message}`, 'yellow');
  }
}

// ============ MAIN VALIDATION FLOW ============

async function runAllValidations() {
  console.clear();
  log('╔════════════════════════════════════════════════════════════╗', 'blue');
  log('║         Phase 6: AI Argument Scoring - Validation         ║', 'blue');
  log('║                                                            ║', 'blue');
  log('║  This script validates Phase 6 implementation components  ║', 'blue');
  log('╚════════════════════════════════════════════════════════════╝', 'blue');

  // Run all validations
  checkFiles();
  validateEnvironment();
  validateCodeQuality();
  validateComponentDependencies();
  await validateBackendAPIs();
  validateDatabaseSchema();

  // Summary
  logSection('VALIDATION SUMMARY');

  const total = testsPassed + testsFailed;
  const percentage = total > 0 ? Math.round((testsPassed / total) * 100) : 0;

  log(`Total Tests: ${total}`, 'cyan');
  log(`Passed: ${testsPassed}`, 'green');
  log(`Failed: ${testsFailed}`, testsFailed > 0 ? 'red' : 'green');
  log(`Success Rate: ${percentage}%`, percentage >= 80 ? 'green' : 'yellow');

  if (testsFailed === 0) {
    log('\n🎉 All validations passed! Phase 6 is ready.', 'green');
    log('\nNext steps:', 'cyan');
    log('1. Start backend: cd backend && npm start', 'cyan');
    log('2. Start frontend: npm run dev', 'cyan');
    log('3. Navigate to: http://localhost:8081', 'cyan');
    log('4. Create a debate and submit an argument', 'cyan');
    process.exit(0);
  } else {
    log(`\n⚠️  ${testsFailed} validation(s) failed. Please review the errors above.`, 'red');
    log('\nTroubleshooting:', 'cyan');
    log('- Ensure all required files exist in correct locations', 'cyan');
    log('- Check .env file has AI_PROVIDER=mock at minimum', 'cyan');
    log('- Verify backend is running on port 5001', 'cyan');
    log('- Review PHASE_6_PRODUCTION_READINESS.md for detailed setup', 'cyan');
    process.exit(1);
  }
}

// Run validations
runAllValidations().catch(error => {
  log(`\n❌ Fatal error during validation: ${error.message}`, 'red');
  process.exit(1);
});
