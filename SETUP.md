# GroupMind AI Debate Arena - Setup & Installation Guide

## Overview

GroupMind is a production-ready AI-powered debate platform with:
- **Secure JWT authentication** with bcrypt password hashing
- **SQLite database** for persistent data storage
- **Express.js REST API** with input validation
- **Real-time Socket.io** for debate discussions
- **Role-based access control** (RBAC)
- **Security hardening** (CORS, rate limiting, helmet)

## System Requirements

- **Node.js**: v16+ (v18+ recommended)
- **npm**: v7+ or yarn/pnpm
- **Python**: 3.8+ (for FastAPI speech service - optional)
- **OS**: macOS, Linux, or Windows with WSL

## Quick Start (Development)

### Step 1: Install Dependencies

#### Frontend
```bash
cd /Users/owner/Projects/GroupMind_AI_Daksh/Groupmind_AI
npm install
```

#### Backend
```bash
cd /Users/owner/Projects/GroupMind_AI_Daksh/Groupmind_AI/backend
npm install
```

#### Python (Optional - for speech-to-text)
```bash
cd /Users/owner/Projects/GroupMind_AI_Daksh/Groupmind_AI
pip install -r requirements.txt
```

---

### Step 2: Environment Configuration

#### Backend Environment Setup

Copy the example environment file:
```bash
cp backend/.env.example backend/.env
```

**Edit `backend/.env`** and configure:

```env
# Server Configuration
NODE_ENV=development
PORT=5001
JWT_SECRET=your-32-character-secret-key-change-this-in-production
JWT_EXPIRES_IN=7d

# Frontend URLs
FRONTEND_URL=http://localhost:8080
FRONTEND_SOCKET_URL=http://localhost:8080

# Database
DATABASE_URL=./groupmind.db

# FastAPI (if using speech service)
FASTAPI_URL=http://localhost:8000
FASTAPI_WS_URL=ws://localhost:8000

# OpenAI (optional, for realtime transcription)
OPENAI_API_KEY=sk-your-key-here

# Security
CORS_ORIGIN=http://localhost:8080,http://localhost:3000
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

#### Frontend Environment Setup

Create `Groupmind_AI/.env` (optional, for custom API URL):
```env
VITE_API_URL=http://localhost:5001/api
```

---

### Step 3: Run the Application

#### Terminal 1: Backend Server
```bash
cd /Users/owner/Projects/GroupMind_AI_Daksh/Groupmind_AI/backend
npm install  # If not done already
npm run dev  # Development with auto-reload
# or
npm start    # Production mode
```

**Expected Output:**
```
✅ Connected to SQLite database at ./groupmind.db
✅ Users table initialized
✅ Debates table initialized
✅ Messages table initialized
✅ Debate Scores table initialized
✅ User Stats table initialized
✅ Debate Participants table initialized
✅ Message Votes table initialized
✅ Database indexes created

============================================================
✅ GroupMind Backend Server Running
============================================================
🌐 HTTP Server: http://localhost:5001
📡 Socket.io: ws://localhost:5001
🔗 Frontend: http://localhost:8080
📝 Environment: development
============================================================
```

#### Terminal 2: Frontend Development Server
```bash
cd /Users/owner/Projects/GroupMind_AI_Daksh/Groupmind_AI
npm run dev  # Starts Vite dev server
```

**Expected Output:**
```
  ➜  Local:   http://localhost:8080/
  ➜  press h + enter to show help
```

#### Terminal 3 (Optional): FastAPI Speech Service
```bash
cd /Users/owner/Projects/GroupMind_AI_Daksh/Groupmind_AI
python -m uvicorn fastapi_live_transcribe:app --reload --port 8000
```

---

### Step 4: Access the Application

Open your browser and navigate to:
```
http://localhost:8080
```

---

## API Documentation

### Authentication Endpoints

#### 1. **Register User**
```bash
POST /api/auth/signup
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "SecurePass123"
}

Response:
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "userId": 1,
    "email": "john@example.com",
    "name": "John Doe",
    "role": "user",
    "tier": "free",
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

#### 2. **Login**
```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePass123"
}

Response:
{
  "success": true,
  "message": "Login successful",
  "data": {
    "userId": 1,
    "email": "john@example.com",
    "name": "John Doe",
    "role": "user",
    "tier": "free",
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

#### 3. **Get Current User Profile**
```bash
GET /api/auth/me
Authorization: Bearer <token>

Response:
{
  "success": true,
  "data": {
    "id": 1,
    "email": "john@example.com",
    "name": "John Doe",
    "role": "user",
    "tier": "free",
    "created_at": "2024-05-26T10:00:00Z",
    "last_login": "2024-05-26T10:05:00Z",
    "stats": {
      "total_debates": 5,
      "debates_won": 3,
      "total_points": 150,
      "average_score": 7.5
    }
  }
}
```

#### 4. **Change Password**
```bash
PUT /api/auth/password
Authorization: Bearer <token>
Content-Type: application/json

{
  "oldPassword": "SecurePass123",
  "newPassword": "NewSecurePass456"
}

Response:
{
  "success": true,
  "message": "Password changed successfully"
}
```

#### 5. **Verify Token**
```bash
POST /api/auth/verify-token
Authorization: Bearer <token>

Response:
{
  "success": true,
  "data": {
    "userId": 1,
    "email": "john@example.com",
    "role": "user"
  }
}
```

---

### Debate Endpoints

#### 1. **Create Debate**
```bash
POST /api/debates
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "AI vs Human Intelligence",
  "description": "Which is superior?",
  "durationMinutes": 10
}
```

#### 2. **Get All Debates**
```bash
GET /api/debates?status=pending&page=1&limit=20
```

#### 3. **Get Debate Details**
```bash
GET /api/debates/:debateId
```

#### 4. **Join Debate**
```bash
POST /api/debates/:debateId/join
Authorization: Bearer <token>
Content-Type: application/json

{
  "role": "debater"  // or "spectator"
}
```

#### 5. **Leave Debate**
```bash
POST /api/debates/:debateId/leave
Authorization: Bearer <token>
```

#### 6. **Get Leaderboard**
```bash
GET /api/debates/leaderboard/all
```

---

## Testing Authentication

### Using cURL

```bash
# 1. Sign up
curl -X POST http://localhost:5001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"TestPass123"}'

# 2. Login
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"TestPass123"}'

# 3. Get profile (replace TOKEN with actual token)
curl -X GET http://localhost:5001/api/auth/me \
  -H "Authorization: Bearer TOKEN"
```

### Using Postman

1. **Create signup request**: POST `http://localhost:5001/api/auth/signup`
2. **Body** (raw JSON):
   ```json
   {
     "name": "Test User",
     "email": "test@example.com",
     "password": "TestPass123"
   }
   ```
3. Copy the `token` from response
4. **Create login request**: POST `http://localhost:5001/api/auth/login`
5. **For authenticated requests**: Add Header `Authorization: Bearer <token>`

---

## Security Features Implemented

### Phase 3: Security ✅

- ✅ **Password Hashing**: bcryptjs with 10 salt rounds
- ✅ **JWT Tokens**: 7-day expiry, secure signature
- ✅ **Input Validation**: Zod schema validation
- ✅ **CORS Hardening**: Restricted origins, credentials
- ✅ **Rate Limiting**: 100 requests/15min, 5 auth attempts/15min
- ✅ **Helmet**: HTTP security headers
- ✅ **Password Requirements**: Min 8 chars, uppercase, lowercase, number
- ✅ **Protected Routes**: Middleware authentication check

### Phase 5: Backend ✅

- ✅ **Express.js API**: REST endpoints with proper HTTP methods
- ✅ **SQLite Database**: Persistent data storage with schema
- ✅ **Error Handling**: Comprehensive error responses
- ✅ **Role-Based Access**: User/Premium/Moderator/Admin roles
- ✅ **Tier System**: Free/Premium features
- ✅ **User Statistics**: Debates, wins, points tracking
- ✅ **Debate Management**: Create, join, leave, delete
- ✅ **Message System**: Arguments with voting and nested replies

---

## Database Schema

Located in [db.js](./backend/db.js):

```
users (id, email, name, password_hash, role, tier, ...)
debates (id, title, description, created_by_id, status, ...)
messages (id, debate_id, user_id, message_text, ...)
debate_scores (id, debate_id, user_id, logic_score, ...)
user_stats (id, user_id, total_debates, debates_won, ...)
debate_participants (id, debate_id, user_id, role, ...)
message_votes (id, message_id, user_id, vote_value, ...)
```

---

## Troubleshooting

### Backend won't start
```bash
# Check if port 5001 is already in use
lsof -iTCP:5001 -sTCP:LISTEN

# Kill existing process if needed
kill -9 <PID>
```

### Database errors
```bash
# Remove old database and restart
rm backend/groupmind.db
npm run dev  # Backend will recreate fresh database
```

### JWT token errors
```bash
# Check JWT_SECRET in .env is set (min 32 chars)
# Token expires after JWT_EXPIRES_IN (default 7d)
# Clear localStorage and login again
```

### CORS errors
```bash
# Verify FRONTEND_URL in backend/.env matches your frontend URL
# Default: http://localhost:8080
```

---

## Production Deployment

Before deploying to production:

1. **Update environment variables**:
   ```env
   NODE_ENV=production
   JWT_SECRET=<generate-strong-32-char-secret>
   FRONTEND_URL=https://yourdomain.com
   ```

2. **Use PostgreSQL instead of SQLite** for scalability

3. **Enable HTTPS** and use httpOnly cookies for tokens

4. **Set up environment secrets** (use tools like dotenv-vault)

5. **Enable database backups** and monitoring

6. **Use a reverse proxy** (nginx) for security

---

## Next Steps

1. ✅ Core authentication and backend implemented
2. ⏳ Implement AI scoring system (using Grok/OpenAI API)
3. ⏳ Add email verification
4. ⏳ Setup payment integration (Stripe for premium tier)
5. ⏳ Deploy to cloud (AWS, Vercel, Railway)
6. ⏳ Setup monitoring and analytics

---

## Support & Issues

For issues or questions:
- Check [troubleshooting section](#troubleshooting)
- Review error logs in terminal
- Verify all environment variables are set correctly
- Check database permissions if SQLite errors occur

---

**Author**: Nehanshu (Phase 3 & 5 Implementation)  
**Project**: GroupMind AI Debate Arena  
**Last Updated**: May 26, 2024
