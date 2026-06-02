# Phase 1-5 Comprehensive Testing Checklist

## Prerequisites
```bash
# Terminal 1: Start Backend (if not running)
cd backend
npm start

# Terminal 2: Start Frontend (if not running)
npm run dev

# Terminal 3: Run tests
cd /Users/owner/Projects/GroupMind_AI_Daksh/Groupmind_AI
```

---

## Part 1: SECURITY & AUTHENTICATION VERIFICATION

### 1.1 User Signup (Create Account)
```bash
curl -X POST http://localhost:5001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "testuser@example.com",
    "password": "TestPass123"
  }'
```
**Expected Response**: 
- Status: `201`
- Contains: `token`, `userId`, `role: "user"`, `tier: "free"`
- ✅ Password must meet requirements (8+ chars, 1 upper, 1 lower, 1 number)

### 1.2 Password Validation Tests
```bash
# Test 1: Too short password (should fail)
curl -X POST http://localhost:5001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "User",
    "email": "short@example.com",
    "password": "Pass1"
  }'
# Expected: 400 - "Password must be at least 8 characters"

# Test 2: No uppercase (should fail)
curl -X POST http://localhost:5001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "User",
    "email": "noupper@example.com",
    "password": "password123"
  }'
# Expected: 400 - "Must contain uppercase"

# Test 3: Duplicate email (should fail)
curl -X POST http://localhost:5001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Another User",
    "email": "testuser@example.com",
    "password": "TestPass456"
  }'
# Expected: 409 - "User with this email already exists"
```

### 1.3 User Login & JWT Token
```bash
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "testuser@example.com",
    "password": "TestPass123"
  }'
```
**Expected Response**: 
- Status: `200`
- Contains: `token` (JWT format: xxx.yyy.zzz)
- Can be decoded to verify `userId`, `email`

### 1.4 Invalid Login Attempts
```bash
# Wrong password
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "testuser@example.com",
    "password": "WrongPass123"
  }'
# Expected: 401 - "Invalid credentials"

# Non-existent user
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "nonexistent@example.com",
    "password": "TestPass123"
  }'
# Expected: 401 - "Invalid credentials"
```

### 1.5 Get Current User Profile (Protected Route)
```bash
# Save token from login response as $TOKEN
TOKEN="your_jwt_token_here"

curl -X GET http://localhost:5001/api/auth/me \
  -H "Authorization: Bearer $TOKEN"
```
**Expected Response**: 
- Status: `200`
- Contains: `userId`, `email`, `name`, `role`, `tier`

### 1.6 Unauthorized Access (Missing/Invalid Token)
```bash
# No token
curl -X GET http://localhost:5001/api/auth/me
# Expected: 401 - "No token provided" or similar

# Invalid token
curl -X GET http://localhost:5001/api/auth/me \
  -H "Authorization: Bearer invalid_token"
# Expected: 401 - "Invalid or expired token"

# Malformed header
curl -X GET http://localhost:5001/api/auth/me \
  -H "Authorization: invalid_token"
# Expected: 401 - Token format error
```

### 1.7 Password Change (Protected Route)
```bash
TOKEN="your_jwt_token_here"

curl -X PUT http://localhost:5001/api/auth/password \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "oldPassword": "TestPass123",
    "newPassword": "NewPass456"
  }'
```
**Expected Response**: 
- Status: `200`
- Message: "Password changed successfully"

### 1.8 Role-Based Access Control
```bash
# Check if normal user can access admin endpoints
# (Requires multiple test users with different roles)
TOKEN="user_token_here"

curl -X GET http://localhost:5001/api/admin/stats \
  -H "Authorization: Bearer $TOKEN"
# Expected: 403 - "Insufficient permissions" or similar
```

---

## Part 2: API & DATABASE VERIFICATION

### 2.1 Create Debate (Protected Route)
```bash
TOKEN="your_jwt_token_here"

curl -X POST http://localhost:5001/api/debates \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "AI vs Human Intelligence",
    "description": "Is artificial intelligence more intelligent than humans?",
    "durationMinutes": 10
  }'
```
**Expected Response**: 
- Status: `201`
- Contains: `debateId`, `title`, `status: "pending"`, `createdAt`

### 2.2 Get All Debates (Public Route)
```bash
curl -X GET "http://localhost:5001/api/debates?status=pending&page=1&limit=20"
```
**Expected Response**: 
- Status: `200`
- Contains: array of debates with pagination metadata
- Can filter by: `status`, `page`, `limit`

### 2.3 Get Single Debate Details
```bash
DEBATE_ID="debate_from_previous_response"

curl -X GET http://localhost:5001/api/debates/$DEBATE_ID
```
**Expected Response**: 
- Status: `200`
- Contains: full debate details

### 2.4 Join Debate (Protected Route)
```bash
TOKEN="second_user_token_or_same_user"
DEBATE_ID="debate_id_here"

curl -X POST http://localhost:5001/api/debates/$DEBATE_ID/join \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "role": "debater_B"
  }'
```
**Expected Response**: 
- Status: `200`
- Message: "Successfully joined debate"

### 2.5 Database Schema Verification
```bash
# Check if database file exists
ls -lh backend/groupmind.db

# Connect to database and verify tables
sqlite3 backend/groupmind.db ".schema"

# Should show:
# - users table
# - debates table
# - messages table
# - debate_scores table
# - user_stats table
# - debate_participants table
# - message_votes table
```

### 2.6 Verify User-Debate Relationship
```bash
sqlite3 backend/groupmind.db

# Count users
SELECT COUNT(*) FROM users;

# List debates
SELECT id, title, created_by_id, status FROM debates;

# Check debate participants
SELECT * FROM debate_participants;

# Verify foreign key constraints are working
.mode column
PRAGMA foreign_keys;  # Should be ON
```

---

## Part 3: FRONTEND CONNECTION VERIFICATION

### 3.1 Frontend Can Reach Backend
Open browser console and run:
```javascript
// Check if API URL is configured correctly
console.log(import.meta.env.VITE_API_URL);

// Test API connectivity
fetch('http://localhost:5001/api')
  .then(res => res.json())
  .then(data => console.log('Backend response:', data))
  .catch(err => console.error('Backend error:', err));
```

### 3.2 Signup Flow in Frontend
1. Navigate to `http://localhost:8080/signup`
2. Fill in: Name, Email, Password
3. Click "Sign Up"
4. **Verify**:
   - ✅ Token saved to localStorage
   - ✅ Redirected to dashboard
   - ✅ User name displayed in navbar

### 3.3 Login Flow in Frontend
1. Log out from dashboard
2. Navigate to `http://localhost:8080/login`
3. Enter email & password
4. Click "Login"
5. **Verify**:
   - ✅ Token saved to localStorage
   - ✅ Redirected to dashboard
   - ✅ Session persists on page reload

### 3.4 Session Restore on App Startup
1. Log in to the app
2. Close browser tab (or refresh)
3. **Verify**:
   - ✅ User stays logged in
   - ✅ Token still valid in localStorage
   - ✅ User info displays correctly

### 3.5 Protected Routes Block Unauthorized Access
1. Open DevTools → Application → Local Storage
2. Delete the `authToken` entry
3. Try to navigate to `/dashboard`
4. **Verify**:
   - ✅ Redirected to `/login`
   - ✅ Cannot access protected routes

### 3.6 Create Debate from Frontend
1. Log in to dashboard
2. Click "Create Debate" button
3. Fill in: Title, Description, Duration
4. Submit
5. **Verify**:
   - ✅ Debate appears in the debates list
   - ✅ Backend confirms with API response
   - ✅ Debate shows in database

### 3.7 Join Debate from Frontend
1. From dashboard, find a pending debate
2. Click "Join as Debater"
3. Select role (Debater A/B or Spectator)
4. **Verify**:
   - ✅ User added to `debate_participants`
   - ✅ Debate room opens
   - ✅ Can send messages

### 3.8 CORS Test (No Errors in Console)
1. Open browser DevTools → Console
2. Perform signup/login/create debate
3. **Verify**:
   - ✅ No CORS errors
   - ✅ No "Mixed Content" errors
   - ✅ All API requests succeed

---

## Part 4: RATE LIMITING & SECURITY MIDDLEWARE

### 4.1 Rate Limit Authentication Endpoint
```bash
# Try to signup 6 times in rapid succession
for i in {1..6}; do
  curl -X POST http://localhost:5001/api/auth/signup \
    -H "Content-Type: application/json" \
    -d "{\"name\": \"User$i\", \"email\": \"user$i@test.com\", \"password\": \"TestPass123\"}"
  echo "Request $i"
done
```
**Expected**: 5th and 6th requests should fail with rate limit message

### 4.2 Helmet Security Headers
```bash
curl -I http://localhost:5001/api

# Should see headers like:
# X-Content-Type-Options: nosniff
# X-Frame-Options: DENY
# Strict-Transport-Security: ...
```

---

## Part 5: SOCKET.IO REAL-TIME FEATURES

### 5.1 Connect to Socket.io
In browser console:
```javascript
const io = require('socket.io-client');
const socket = io('http://localhost:5001');

socket.on('connect', () => {
  console.log('Connected to socket:', socket.id);
});

socket.on('disconnect', () => {
  console.log('Disconnected from socket');
});
```

### 5.2 Get Debates via Socket
```javascript
socket.emit('get_debates', {}, (response) => {
  console.log('Debates:', response);
});
```

### 5.3 Create Debate via Socket
```javascript
socket.emit('create_debate', {
  title: 'Socket Test Debate',
  description: 'Testing real-time updates'
}, (response) => {
  console.log('Created:', response);
});
```

---

## Quick Summary Checklist

- [ ] **Auth**: Signup, Login, Invalid credentials all work correctly
- [ ] **Passwords**: Validation, hashing, and change password working
- [ ] **Tokens**: JWT generation, expiration, and validation
- [ ] **Protected Routes**: Correctly require authentication
- [ ] **Database**: All 7 tables exist with correct schema
- [ ] **API Endpoints**: Create, read, list debates working
- [ ] **Frontend**: Can call all backend APIs
- [ ] **Session**: Persists on page reload
- [ ] **Routing**: Protected routes redirect unauthorized users
- [ ] **CORS**: No cross-origin errors
- [ ] **Rate Limiting**: Auth endpoints are rate-limited
- [ ] **Security Headers**: Helmet headers present
- [ ] **Socket.io**: Real-time connection works

---

## Status Report

**If ALL items pass**: ✅ Phases 1-5 are production-ready
**If ANY items fail**: ⚠️ Fix identified issues before Phase 6

---

## Common Issues & Fixes

| Issue | Cause | Fix |
|-------|-------|-----|
| 404 on `/api/debates` | Backend not running | Run `npm start` in backend dir |
| CORS errors | Wrong FRONTEND_URL in .env | Check backend/.env FRONTEND_URL |
| 401 on protected routes | Token missing/expired | Verify token in Authorization header |
| Database not found | SQLite not initialized | Run `node backend/server.mjs` once |
| Port already in use | Another process on 5001/8080 | `lsof -i :5001` and kill process |
