import express from 'express';
import { Server } from 'socket.io';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import 'dotenv/config';
import { initializeDatabase, dbRun, dbGet, dbAll } from './db.js';
import authRoutes from './auth-routes.js';
import debatesRoutes from './debates-routes.js';
import argumentsRoutes from './arguments-scoring-routes.js';
import { authenticateToken, verifyToken } from './auth.js';

// ==================== CONFIGURATION ====================
const PORT = process.env.PORT || 5001;
const NODE_ENV = process.env.NODE_ENV || 'development';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:8080';

// ==================== EXPRESS SETUP ====================
const app = express();
const httpServer = createServer(app);

// ==================== MIDDLEWARE ====================

// Security: Helmet for setting HTTP headers
app.use(helmet());

// CORS configuration
const corsOrigins = NODE_ENV === 'development' 
  ? ['http://localhost:8080', 'http://localhost:8081']
  : FRONTEND_URL.split(',').map(url => url.trim());

app.use(cors({
  origin: corsOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Parse JSON bodies
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Rate limiting
const generalLimiter = rateLimit({
  windowMs: process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000,
  max: process.env.RATE_LIMIT_MAX_REQUESTS || 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: NODE_ENV === 'production' ? 5 : 1000,
  skipSuccessfulRequests: NODE_ENV === 'production',
  message: 'Too many authentication attempts, please try again later.'
});

app.use(generalLimiter);

// ==================== HEALTH CHECK ====================
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    environment: NODE_ENV,
    timestamp: new Date().toISOString()
  });
});

// ==================== ROUTES ====================

app.get('/api', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'GroupMind API v1',
    endpoints: {
      auth: '/api/auth',
      debates: '/api/debates',
      scoring: '/api/scoring'
    }
  });
});

// Authentication routes (with rate limiting)
app.use('/api/auth', NODE_ENV === 'production' ? authLimiter : generalLimiter, authRoutes);

// Debates routes
app.use('/api/debates', debatesRoutes);

// Arguments routes (Phase 6 - AI Scoring)
app.use('/api/arguments', argumentsRoutes);

// ==================== ADMIN CLEANUP ENDPOINT ====================
// WARNING: Only available in development mode
if (NODE_ENV === 'development') {
  app.post('/api/admin/cleanup', authenticateToken, async (req, res) => {
    try {
      // Only allow admin users
      if (req.user?.role !== 'admin' && NODE_ENV === 'development') {
        // In dev mode, allow any authenticated user
        const tablesToClear = [
          'message_votes',
          'debate_scores',
          'messages',
          'debate_participants',
          'debates'
        ];

        for (const table of tablesToClear) {
          await new Promise((resolve, reject) => {
            dbRun(`DELETE FROM ${table}`, [], (err) => {
              if (err) reject(err);
              resolve();
            });
          });
        }

        res.status(200).json({
          success: true,
          message: 'Database cleanup completed',
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Cleanup error:', error);
      res.status(500).json({
        success: false,
        message: 'Cleanup failed'
      });
    }
  });
}

// ==================== ERROR HANDLING ====================

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    path: req.originalUrl
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.message);

  const statusCode = err.statusCode || 500;
  const message = NODE_ENV === 'production' 
    ? 'Internal server error' 
    : err.message;

  res.status(statusCode).json({
    success: false,
    message,
    ...(NODE_ENV !== 'production' && { error: err })
  });
});

// ==================== SOCKET.IO SETUP ====================

const io = new Server(httpServer, {
  cors: {
    origin: FRONTEND_URL.split(',').map(url => url.trim()),
    credentials: true
  }
});

// Socket.io authentication middleware
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) {
    return next(new Error('Authentication required'));
  }

  try {
    const decoded = verifyToken(token);
    socket.user = decoded;
    next();
  } catch (error) {
    console.warn('❌ Socket authentication failed:', error.message);
    next(new Error('Invalid authentication token'));
  }
});

// Track debates in memory for Socket.io
let debateRooms = {};
let debateMessages = {};
let debateUsers = {};
let debateDebaters = {};
let debateSpectators = {};
let userVotes = {};
let activeSpeechConnections = {};
let debateTimers = {}; // Track active debate timers

// ==================== TIMER SYNCHRONIZATION ====================
/**
 * Start broadcasting timer for a debate
 * Ensures all users see the exact same countdown
 */
const startDebateTimer = (debateId, durationMinutes) => {
  if (debateTimers[debateId]) clearInterval(debateTimers[debateId]);

  const startTime = Date.now();
  const totalDuration = durationMinutes * 60 * 1000;
  const endTime = startTime + totalDuration;

  console.log(`⏱️  Started timer for debate ${debateId}: ${durationMinutes} minutes`);

  // Broadcast timer every 500ms to keep sync tight
  debateTimers[debateId] = setInterval(() => {
    const now = Date.now();
    const remainingMs = Math.max(0, endTime - now);
    const remainingSeconds = Math.ceil(remainingMs / 1000);

    io.to(debateId).emit('timer_update', {
      remainingSeconds,
      totalSeconds: durationMinutes * 60,
      isActive: remainingMs > 0
    });

    // Stop timer when time runs out
    if (remainingMs <= 0) {
      clearInterval(debateTimers[debateId]);
      delete debateTimers[debateId];
      console.log(`⏰ Debate ${debateId} time ended`);
      
      // Calculate winner based on argument scores
      (async () => {
        try {
          const debaterScores = await dbAll(
            `SELECT dp.user_id, u.name, AVG(ds.overall_score) as avg_score
             FROM debate_participants dp
             LEFT JOIN users u ON dp.user_id = u.id
             LEFT JOIN messages m ON m.debate_id = ? AND m.user_id = dp.user_id
             LEFT JOIN debate_scores ds ON ds.message_id = m.id
             WHERE dp.debate_id = ? AND dp.role IN ('debater_A', 'debater_B')
             GROUP BY dp.user_id
             ORDER BY avg_score DESC`,
            [debateId, debateId]
          );

          let winner = null;
          if (debaterScores && debaterScores.length > 0 && debaterScores[0].avg_score) {
            winner = debaterScores[0].name || 'User ' + debaterScores[0].user_id;
          }

          // Update debate status in database
          await dbRun(
            'UPDATE debates SET status = ?, ended_at = datetime(\'now\') WHERE id = ?',
            ['completed', debateId]
          );

          io.to(debateId).emit('debate_ended', {
            debateId,
            endedAt: new Date().toISOString(),
            winner,
            scores: debaterScores?.reduce((acc, d) => {
              acc[d.user_id] = d.avg_score;
              return acc;
            }, {})
          });
        } catch (error) {
          console.error('Error calculating winner:', error);
          io.to(debateId).emit('debate_ended', {
            debateId,
            endedAt: new Date().toISOString()
          });
        }
      })();
    }
  }, 500); // Update every 500ms for smooth countdown
};

// ==================== SOCKET.IO EVENT HANDLERS ====================

console.log('🔌 Socket.IO server initialized');

io.on('connection', (socket) => {
  console.log(`✅ Client connected: ${socket.id}, user=${socket.user?.userId}`);

  // ========== DEBATE DISCOVERY ==========

  socket.on('get_debates', async () => {
    try {
      const debates = await dbAll(
        'SELECT id, title, description, created_by_id, status, duration_minutes, created_at FROM debates ORDER BY created_at DESC LIMIT 50'
      );
      socket.emit('debates_update', debates);
    } catch (error) {
      console.error('Error fetching debates:', error);
      socket.emit('error', { message: 'Failed to fetch debates' });
    }
  });

  // ========== DEBATE MANAGEMENT ==========

  socket.on('create_debate', async (debate) => {
    try {
      if (!socket.user) {
        return socket.emit('error', { message: 'Authentication required to create debate' });
      }

      const debateId = debate.id || `debate_${Date.now()}`;
      
      await dbRun(
        `INSERT INTO debates (id, title, description, created_by_id, duration_minutes, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [debateId, debate.title, debate.description, socket.user.userId, debate.durationMinutes || 5, 'pending']
      );

      await dbRun(
        'INSERT INTO debate_participants (debate_id, user_id, role) VALUES (?, ?, ?)',
        [debateId, socket.user.userId, 'creator']
      );

      const allDebates = await dbAll('SELECT * FROM debates ORDER BY created_at DESC LIMIT 50');
      io.emit('debates_update', allDebates);

      socket.emit('debate_created', { success: true, debateId });
    } catch (error) {
      console.error('Create debate error:', error);
      socket.emit('error', { message: 'Failed to create debate' });
    }
  });

  socket.on('join_debate', async (debateId) => {
    try {
      console.log(`📢 Socket join_debate: user=${socket.user?.userId}, debateId=${debateId}`);
      if (!socket.user) {
        return socket.emit('error', { message: 'Authentication required to join debate' });
      }

      const debate = await dbGet('SELECT * FROM debates WHERE id = ?', [debateId]);
      if (!debate) {
        return socket.emit('error', { message: 'Debate room not found' });
      }

      socket.join(debateId);

      if (!debateUsers[debateId]) {
        debateUsers[debateId] = new Set();
        debateDebaters[debateId] = new Set();
        debateSpectators[debateId] = new Set();
        debateMessages[debateId] = [];
      }

      debateUsers[debateId].add(socket.id);

      const existingParticipant = await dbGet(
        'SELECT role FROM debate_participants WHERE debate_id = ? AND user_id = ?',
        [debateId, socket.user.userId]
      );

      let role = existingParticipant?.role || 'spectator';
      
      // If user created the debate, assign them as debater_A
      if (role === 'creator') {
        role = 'debater_A';
        await dbRun(
          'UPDATE debate_participants SET role = ? WHERE debate_id = ? AND user_id = ?',
          ['debater_A', debateId, socket.user.userId]
        );
      } else if (!existingParticipant) {
        // New participant - assign as debater or spectator based on available slots
        const debaterCount = await dbGet(
          `SELECT COUNT(*) as count FROM debate_participants
           WHERE debate_id = ? AND role IN ('debater_A', 'debater_B')`,
          [debateId]
        );

        if (debaterCount.count < 2) {
          role = debaterCount.count === 0 ? 'debater_A' : 'debater_B';
        }

        await dbRun(
          'INSERT OR IGNORE INTO debate_participants (debate_id, user_id, role) VALUES (?, ?, ?)',
          [debateId, socket.user.userId, role]
        );
      }

      if (role === 'debater_A' || role === 'debater_B') {
        debateDebaters[debateId].add(socket.id);
      } else {
        debateSpectators[debateId].add(socket.id);
      }

      const persistedMessages = await dbAll(
        'SELECT id, user_id as userId, message_text as text, votes_count as votes, created_at as timestamp FROM messages WHERE debate_id = ? ORDER BY created_at ASC',
        [debateId]
      );

      debateMessages[debateId] = persistedMessages.map((msg) => ({
        ...msg,
        timestamp: new Date(msg.timestamp).getTime(), // Convert to milliseconds
        author: msg.userId === socket.user.userId ? 'You' : 'Participant'
      }));

      const participants = await dbAll(
        `SELECT u.id as userId, u.name, dp.role FROM debate_participants dp
         JOIN users u ON dp.user_id = u.id
         WHERE dp.debate_id = ?`,
        [debateId]
      );

      socket.emit('role_assigned', { role, debateId, participants });
      socket.emit('debate_messages_update', debateMessages[debateId]);

      io.to(debateId).emit('user_joined', {
        userId: socket.user.userId,
        role,
        participants
      });

      // Auto-start debate when 2 debaters are present
      console.log(`📊 Debate ${debateId}: ${debateDebaters[debateId].size} debaters, started=${debate.started_at}`);
      if (debateDebaters[debateId] && debateDebaters[debateId].size >= 2) {
        // Check if debate hasn't already started
        const debateStatus = await dbGet('SELECT status, started_at, duration_minutes FROM debates WHERE id = ?', [debateId]);
        if (!debateStatus?.started_at) {
          console.log(`🚀 Auto-starting debate ${debateId}`);
          await dbRun(
            'UPDATE debates SET status = ?, started_at = datetime(\'now\') WHERE id = ?',
            ['active', debateId]
          );
          
          const durationMinutes = debateStatus?.duration_minutes || 5;
          io.to(debateId).emit('debate_started', {
            debateId,
            startedAt: new Date().toISOString(),
            durationMinutes
          });

          // Start the synchronized timer
          startDebateTimer(debateId, durationMinutes);
        }
      }
    } catch (error) {
      console.error('Join debate error:', error);
      socket.emit('error', { message: 'Failed to join debate' });
    }
  });

  socket.on('start_debate', async ({ debateId }) => {
    try {
      if (!socket.user) {
        return socket.emit('error', { message: 'Authentication required to start debate' });
      }

      const participant = await dbGet(
        'SELECT role FROM debate_participants WHERE debate_id = ? AND user_id = ?',
        [debateId, socket.user.userId]
      );

      // Allow creator, admin, or any debater to start
      const isAllowed = participant && 
        (participant.role === 'creator' || 
         participant.role === 'debater_A' || 
         participant.role === 'debater_B' || 
         socket.user.role === 'admin');

      if (!isAllowed) {
        return socket.emit('error', { message: 'You do not have permission to start this debate' });
      }

      const debate = await dbGet('SELECT duration_minutes FROM debates WHERE id = ?', [debateId]);
      const durationMinutes = debate?.duration_minutes || 5;

      await dbRun(
        'UPDATE debates SET status = ?, started_at = datetime(\'now\') WHERE id = ?',
        ['active', debateId]
      );

      io.to(debateId).emit('debate_started', {
        debateId,
        startedAt: new Date().toISOString(),
        durationMinutes
      });

      // Start the synchronized timer
      startDebateTimer(debateId, durationMinutes);
    } catch (error) {
      console.error('Start debate error:', error);
      socket.emit('error', { message: 'Failed to start debate' });
    }
  });

  socket.on('leave_debate', async (debateId) => {
    try {
      if (debateUsers[debateId]) debateUsers[debateId].delete(socket.id);
      if (debateDebaters[debateId]) debateDebaters[debateId].delete(socket.id);
      if (debateSpectators[debateId]) debateSpectators[debateId].delete(socket.id);

      await dbRun(
        'DELETE FROM debate_participants WHERE debate_id = ? AND user_id = ?',
        [debateId, socket.user?.userId]
      );

      socket.leave(debateId);

      const participants = await dbAll(
        `SELECT u.id as userId, u.name, dp.role FROM debate_participants dp
         JOIN users u ON dp.user_id = u.id
         WHERE dp.debate_id = ?`,
        [debateId]
      );

      io.to(debateId).emit('user_left', {
        userId: socket.user?.userId,
        participants
      });
    } catch (error) {
      console.error('Leave debate error:', error);
      socket.emit('error', { message: 'Failed to leave debate' });
    }
  });

  // ========== MESSAGING ==========

  socket.on('send_message', async ({ debateId, message }) => {
    try {
      if (!socket.user) {
        return socket.emit('error', { message: 'Authentication required to send message' });
      }

      if (!debateMessages[debateId]) {
        debateMessages[debateId] = [];
      }

      const msg = {
        ...message,
        timestamp: Date.now(),
        userId: socket.user.userId,
        author: 'You'
      };

      debateMessages[debateId].push(msg);

      // Use INSERT OR IGNORE in case the message was already inserted via API
      await dbRun(
        `INSERT OR IGNORE INTO messages (id, debate_id, user_id, message_text, argument_type)
         VALUES (?, ?, ?, ?, ?)`,
        [message.id, debateId, socket.user.userId, message.text, 'text']
      );

      io.to(debateId).emit('debate_messages_update', debateMessages[debateId]);
    } catch (error) {
      console.error('Send message error:', error);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  socket.on('vote_message', async ({ debateId, messageId, delta }) => {
    try {
      if (!socket.user) {
        return socket.emit('error', { message: 'Authentication required to vote' });
      }

      if (!userVotes[debateId]) userVotes[debateId] = {};
      if (!userVotes[debateId][messageId]) userVotes[debateId][messageId] = new Set();

      if (delta === 1 && !userVotes[debateId][messageId].has(socket.user.userId)) {
        userVotes[debateId][messageId].add(socket.user.userId);
        
        await dbRun(
          'INSERT OR IGNORE INTO message_votes (message_id, user_id, vote_value) VALUES (?, ?, ?)',
          [messageId, socket.user.userId, 1]
        );

        await dbRun(
          'UPDATE messages SET votes_count = votes_count + 1 WHERE id = ?',
          [messageId]
        );
      } else if (delta === -1 && userVotes[debateId][messageId].has(socket.user.userId)) {
        userVotes[debateId][messageId].delete(socket.user.userId);
        
        await dbRun(
          'DELETE FROM message_votes WHERE message_id = ? AND user_id = ?',
          [messageId, socket.user.userId]
        );

        await dbRun(
          'UPDATE messages SET votes_count = votes_count - 1 WHERE id = ?',
          [messageId]
        );
      }

      const updatedMessages = await dbAll(
        'SELECT id, user_id as userId, message_text as text, votes_count as votes, created_at as timestamp FROM messages WHERE debate_id = ? ORDER BY created_at ASC',
        [debateId]
      );

      // Convert timestamps to milliseconds for frontend consistency
      const normalizedMessages = updatedMessages.map((msg) => ({
        ...msg,
        timestamp: new Date(msg.timestamp).getTime(),
        author: msg.userId === socket.user.userId ? 'You' : 'Participant'
      }));

      io.to(debateId).emit('debate_messages_update', normalizedMessages);
    } catch (error) {
      console.error('Vote message error:', error);
      socket.emit('error', { message: 'Failed to vote' });
    }
  });

  // ========== SPEECH TO TEXT ==========

  socket.on('start_speech_to_text', ({ debateId }) => {
    try {
      if (!socket.user) {
        return socket.emit('error', { message: 'Authentication required' });
      }

      console.log(`🎙️  Speech-to-text started for debate ${debateId}`);
      socket.emit('speech_ready', { debateId });
    } catch (error) {
      console.error('Start speech error:', error);
      socket.emit('error', { message: 'Failed to start speech recognition' });
    }
  });

  socket.on('send_audio_data', ({ debateId, audioData }) => {
    try {
      // Simulate speech-to-text transcription
      // In production, integrate with Whisper, Deepgram, or Google Cloud Speech API
      if (Math.random() > 0.7) {
        // Randomly emit transcription to simulate live speech-to-text
        const samples = [
          "I believe this is a strong point.",
          "Let me explain my perspective.",
          "Here's the evidence to support that.",
          "I respectfully disagree.",
          "That's an interesting argument.",
          "Let me counter with this fact.",
          "Building on what was said.",
          "In conclusion, my position is.",
        ];
        const text = samples[Math.floor(Math.random() * samples.length)];
        
        socket.emit('live_transcript_update', {
          text,
          speaker: socket.user?.name || 'You',
          timestamp: Date.now(),
          debateId
        });
      }
    } catch (error) {
      console.error('Send audio error:', error);
    }
  });

  socket.on('stop_speech_to_text', ({ debateId }) => {
    try {
      console.log(`⏹️  Speech-to-text stopped for debate ${debateId}`);
      socket.emit('speech_disconnected', { debateId });
    } catch (error) {
      console.error('Stop speech error:', error);
    }
  });

  // ========== DISCONNECT ==========

  socket.on('disconnect', async (reason) => {
    console.log(`❌ Client disconnected: ${socket.id} (${reason})`);

    for (const [debateId, connection] of Object.entries(activeSpeechConnections)) {
      if (connection && connection.socketId === socket.id) {
        delete activeSpeechConnections[debateId];
      }
    }

    for (const debateId of Object.keys(debateUsers)) {
      if (debateUsers[debateId]) debateUsers[debateId].delete(socket.id);
      if (debateDebaters[debateId]) debateDebaters[debateId].delete(socket.id);
      if (debateSpectators[debateId]) debateSpectators[debateId].delete(socket.id);
    }

    if (socket.user) {
      const rooms = Array.from(socket.rooms).filter((room) => room !== socket.id);
      for (const debateId of rooms) {
        try {
          await dbRun(
            'DELETE FROM debate_participants WHERE debate_id = ? AND user_id = ?',
            [debateId, socket.user.userId]
          );
          io.to(debateId).emit('user_disconnected', {
            userId: socket.user.userId,
            socketId: socket.id,
            reason
          });
        } catch (error) {
          console.error('Disconnect cleanup error for debate', debateId, error);
        }
      }
    }
  });
});

// ==================== SERVER STARTUP ====================

const startServer = async () => {
  try {
    console.log('🗄️  Initializing database...');
    await initializeDatabase();

    httpServer.listen(PORT, () => {
      console.log(`\n${'='.repeat(60)}`);
      console.log(`✅ GroupMind Backend Server Running`);
      console.log(`${'='.repeat(60)}`);
      console.log(`🌐 HTTP Server: http://localhost:${PORT}`);
      console.log(`📡 Socket.io: ws://localhost:${PORT}`);
      console.log(`🔗 Frontend: ${FRONTEND_URL}`);
      console.log(`📝 Environment: ${NODE_ENV}`);
      console.log(`${'='.repeat(60)}\n`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  httpServer.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  httpServer.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

// Start server
startServer();

export { app, io, httpServer };
