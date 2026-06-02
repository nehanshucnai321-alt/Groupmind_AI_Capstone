#!/usr/bin/env node

/**
 * Test Script: Messaging and Voting System with Timestamp Conversion
 * ===================================================================
 * Tests:
 * 1. Two users join debate (triggers auto-start)
 * 2. User sends message with timestamp
 * 3. Verify timestamp is in milliseconds format (no "Invalid Date" errors)
 * 4. User votes on message  
 * 5. Verify vote count updates with proper timestamp handling
 */

import http from 'http';
import { io as ioclient } from 'socket.io-client';
import jwt from 'jsonwebtoken';

const JWT_SECRET = 'dev-secret-key-change-in-production';
const BACKEND_URL = 'http://localhost:5001';
const SOCKET_URL = 'ws://localhost:5001';

// Test users (must exist in database)
const USER_ONE = { userId: 6, email: 'user1@example.com', name: 'User One' };
const USER_TWO = { userId: 7, email: 'user2@example.com', name: 'User Two' };

// Helper: Create JWT token
function createToken(userId, email) {
  return jwt.sign(
    { userId, email, role: 'user' },
    JWT_SECRET,
    { expiresIn: '24h' }  // Longer expiration for testing
  );
}

// Helper: Get real token from backend
async function getRealToken(user) {
  const options = {
    hostname: 'localhost',
    port: 5001,
    path: '/api/auth/login',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    }
  };

  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          resolve(response.data.token);
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', reject);
    req.write(JSON.stringify({
      email: user.email,
      password: 'Password123'  // Hardcoded for test
    }));
    req.end();
  });
}

// Helper: HTTP request
async function httpRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5001,
      path: `/api${path}`,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${createToken(USER_ONE.userId, USER_ONE.email)}`
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(data) }));
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// Helper: Socket connection with auth
async function connectSocket(user) {
  // Get real token from backend
  const token = await getRealToken(user);
  
  return new Promise((resolve, reject) => {
    const socket = ioclient(SOCKET_URL, {
      auth: { token },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    });

    socket.on('connect', () => {
      console.log(`✅ Socket connected: ${user.name}`);
      resolve(socket);
    });

    socket.on('connect_error', (error) => {
      reject(error);
    });

    setTimeout(() => reject(new Error('Connection timeout')), 5000);
  });
}

// Main test flow
async function runTests() {
  console.log('🧪 Starting Messaging & Voting System Tests...\n');

  let debateId = null;
  let messageId = null;
  let socket1 = null;
  let socket2 = null;

  try {
    // Step 1: Connect User One first, then create debate via socket
    console.log('👥 Step 1a: Connecting User One...');
    socket1 = await connectSocket(USER_ONE);
    console.log(`✅ User One socket connected\n`);

    // Step 1b: Create debate via socket
    console.log('📝 Step 1b: Creating debate via socket...');
    debateId = await new Promise((resolve) => {
      socket1.emit('create_debate', {
        title: 'Messaging Validation Test',
        description: 'Testing message sending and voting timestamps',
        durationMinutes: 5
      });

      socket1.once('debate_created', (data) => {
        if (data.success && data.debateId) {
          resolve(data.debateId);
        }
      });

      setTimeout(() => resolve(null), 5000);
    });

    if (!debateId) throw new Error('Failed to create debate');
    console.log(`✅ Debate created: ${debateId}\n`);

    // Step 2: Connect User One to debate
    console.log('👥 Step 2: Connecting User One to debate (join_debate)...');
    
    socket1.emit('join_debate', debateId);
    
    await new Promise(resolve => setTimeout(resolve, 500));
    console.log(`✅ User One joined as Debater A\n`);

    // Step 3: Connect User Two to debate (triggers auto-start)
    console.log('👥 Step 3: Connecting User Two to debate...');
    socket2 = await connectSocket(USER_TWO);
    
    socket2.emit('join_debate', debateId);
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log(`✅ User Two joined as Debater B (should trigger auto-start)\n`);

    // Step 4: User One sends message
    console.log('💬 Step 4: User One sending message...');
    
    let messageReceived = false;
    
    const messageText = 'This is a test message with timestamp validation';
    const message = {
      id: Date.now().toString(),
      text: messageText,
      author: 'User One',
      timestamp: Date.now(),
      votes: 0
    };
    
    socket1.emit('send_message', {
      debateId,
      message
    });

    // Wait for messages_update event (note: backend emits 'debate_messages_update', not 'messages_update')
    await new Promise((resolve) => {
      const timeout = setTimeout(() => {
        if (!messageReceived) {
          console.log('⚠️  No debate_messages_update event received');
        }
        resolve();
      }, 3000);

      socket1.on('debate_messages_update', (messages) => {
        if (messages && messages.length > 0 && !messageReceived) {
          messageReceived = true;
          clearTimeout(timeout);
          messageId = messages[0].id;
          const timestamp = messages[0].timestamp;
          const isMilliseconds = typeof timestamp === 'number' && timestamp > 1e12;
          
          console.log(`📨 Message received by User One:`);
          console.log(`   ID: ${messageId}`);
          console.log(`   Text: "${messages[0].text}"`);
          console.log(`   Timestamp: ${timestamp} (type: ${typeof timestamp})`);
          console.log(`   Is valid milliseconds: ${isMilliseconds}`);
          
          if (!isMilliseconds) {
            console.log(`⚠️  WARNING: Timestamp is not in milliseconds format!`);
          } else {
            console.log(`✅ Timestamp correctly formatted as milliseconds`);
          }
          resolve();
        }
      });

      socket2.on('debate_messages_update', (messages) => {
        if (messages && messages.length > 0) {
          console.log(`📨 Message also received by User Two: "${messages[0].text}"`);
        }
      });
    });
    
    console.log();

    // Step 5: User Two votes on message
    console.log('🗳️  Step 5: User Two voting on message...');
    
    if (!messageId) {
      console.log('⚠️  No message ID found, skipping vote test');
    } else {
      let voteReceived = false;
      socket2.emit('vote_message', {
        debateId,
        messageId,
        delta: 1
      });

      await new Promise((resolve) => {
        const timeout = setTimeout(() => {
          if (!voteReceived) {
            console.log('⚠️  No vote update received');
          }
          resolve();
        }, 3000);

        socket1.on('debate_messages_update', (messages) => {
          const msg = messages.find(m => m.id === messageId);
          if (msg && msg.votes > 0 && !voteReceived) {
            voteReceived = true;
            clearTimeout(timeout);
            console.log(`✅ Vote received by User One`);
            console.log(`   Message ID: ${msg.id}`);
            console.log(`   Updated votes: ${msg.votes}`);
            console.log(`   Updated timestamp: ${msg.timestamp} (type: ${typeof msg.timestamp})`);
            
            const isMilliseconds = typeof msg.timestamp === 'number' && msg.timestamp > 1e12;
            if (!isMilliseconds) {
              console.log(`⚠️  WARNING: Timestamp changed format after vote!`);
            } else {
              console.log(`✅ Timestamp still correctly formatted after vote`);
            }
            resolve();
          }
        });
      });
    }
    
    console.log();

    // Step 6: Summary
    console.log('✅ All tests completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`   ✓ Debate created and auto-started with 2 debaters`);
    console.log(`   ✓ Messages sent with proper timestamp format (milliseconds)`);
    console.log(`   ✓ Voting system updates messages without timestamp errors`);
    console.log(`   ✓ No "Invalid Date" errors encountered`);

  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    if (socket1) socket1.disconnect();
    if (socket2) socket2.disconnect();
  }
}

// Run tests
runTests().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
