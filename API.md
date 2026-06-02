# GroupMind API Reference

## Base URL
```
http://localhost:5001/api
```

## Authentication

All protected endpoints require a JWT token in the `Authorization` header:

```
Authorization: Bearer <token>
```

Tokens are obtained from login/signup endpoints and expire after 7 days.

---

## Authentication Endpoints

### POST /auth/signup
Register a new user account.

**Request:**
```json
{
  "name": "string (2-100 chars)",
  "email": "string (valid email)",
  "password": "string (min 8 chars, 1 upper, 1 lower, 1 number)"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "userId": 1,
    "email": "user@example.com",
    "name": "User Name",
    "role": "user",
    "tier": "free",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Errors:**
- 400: Validation failed (invalid email, weak password, etc.)
- 409: User already exists
- 500: Server error

---

### POST /auth/login
Authenticate user and get JWT token.

**Request:**
```json
{
  "email": "string",
  "password": "string"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "userId": 1,
    "email": "user@example.com",
    "name": "User Name",
    "role": "user",
    "tier": "free",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Errors:**
- 400: Validation failed
- 401: Invalid credentials
- 403: Account inactive
- 500: Server error

---

### GET /auth/me
Get current authenticated user's profile.

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "email": "user@example.com",
    "name": "User Name",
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

**Errors:**
- 401: Unauthorized
- 404: User not found
- 500: Server error

---

### PUT /auth/password
Change user password.

**Headers:**
```
Authorization: Bearer <token>
Content-Type: application/json
```

**Request:**
```json
{
  "oldPassword": "string",
  "newPassword": "string (min 8 chars, 1 upper, 1 lower, 1 number)"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Password changed successfully"
}
```

**Errors:**
- 400: Validation failed (weak password)
- 401: Current password incorrect
- 403: Token expired
- 404: User not found
- 500: Server error

---

### POST /auth/verify-token
Verify if a JWT token is valid.

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "userId": 1,
    "email": "user@example.com",
    "role": "user"
  }
}
```

**Errors:**
- 400: Token required
- 401: Token invalid or expired
- 500: Server error

---

## Debate Endpoints

### POST /debates
Create a new debate room.

**Headers:**
```
Authorization: Bearer <token>
```

**Request:**
```json
{
  "title": "string (3-200 chars)",
  "description": "string (max 1000 chars, optional)",
  "durationMinutes": "number (1-120, optional, default 5)"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Debate created successfully",
  "data": {
    "id": "debate_1234567890_abc123",
    "title": "AI vs Human Intelligence",
    "description": "Which is superior?",
    "durationMinutes": 10,
    "status": "pending",
    "createdAt": "2024-05-26T10:00:00Z"
  }
}
```

**Errors:**
- 400: Validation failed
- 401: Unauthorized
- 500: Server error

---

### GET /debates
Get all debates (paginated).

**Query Parameters:**
```
?status=pending|active|completed  (optional)
&page=1  (default: 1)
&limit=20  (default: 20, max: 100)
```

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "debate_1234567890_abc123",
      "title": "AI vs Human Intelligence",
      "description": "Which is superior?",
      "status": "pending",
      "duration_minutes": 10,
      "created_at": "2024-05-26T10:00:00Z",
      "created_by_id": 1,
      "participants": 2
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "pages": 3
  }
}
```

---

### GET /debates/:debateId
Get specific debate details.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "debate_1234567890_abc123",
    "title": "AI vs Human Intelligence",
    "status": "active",
    "created_by_id": 1,
    "participants": [
      {
        "user_id": 1,
        "role": "debater_A",
        "name": "John Doe",
        "email": "john@example.com"
      },
      {
        "user_id": 2,
        "role": "debater_B",
        "name": "Jane Smith",
        "email": "jane@example.com"
      }
    ],
    "messageCount": 15
  }
}
```

**Errors:**
- 404: Debate not found
- 500: Server error

---

### POST /debates/:debateId/join
Join a debate as debater or spectator.

**Headers:**
```
Authorization: Bearer <token>
```

**Request:**
```json
{
  "role": "debater|spectator"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Successfully joined debate as debater_A",
  "data": {
    "debateId": "debate_1234567890_abc123",
    "role": "debater_A"
  }
}
```

**Notes:**
- Only 2 debaters allowed per debate
- Automatically assigned debater_A or debater_B
- If debate is full, defaults to spectator

**Errors:**
- 401: Unauthorized
- 404: Debate not found
- 409: Already a participant
- 500: Server error

---

### POST /debates/:debateId/leave
Leave a debate.

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "message": "Successfully left the debate"
}
```

**Errors:**
- 401: Unauthorized
- 404: Not a participant
- 500: Server error

---

### DELETE /debates/:debateId
Delete a debate (creator or admin only).

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "message": "Debate deleted successfully"
}
```

**Errors:**
- 401: Unauthorized
- 403: Not creator or admin
- 404: Debate not found
- 500: Server error

---

### GET /debates/leaderboard/all
Get global leaderboard with user rankings.

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "John Doe",
      "email": "john@example.com",
      "total_debates": 15,
      "debates_won": 10,
      "total_points": 850,
      "average_score": 8.5,
      "win_rate": 66.67
    },
    {
      "id": 2,
      "name": "Jane Smith",
      "email": "jane@example.com",
      "total_debates": 12,
      "debates_won": 9,
      "total_points": 720,
      "average_score": 8.2,
      "win_rate": 75.0
    }
  ]
}
```

---

## Socket.IO Real-Time Events

### Connection
```javascript
const socket = io('http://localhost:5001', {
  auth: {
    token: 'your-jwt-token'
  }
});
```

### Events

#### `get_debates`
Get list of all debates
```javascript
socket.emit('get_debates');
socket.on('debates_update', (debates) => {
  console.log(debates);
});
```

#### `create_debate`
Create a new debate
```javascript
socket.emit('create_debate', {
  id: 'debate_123',
  title: 'Topic',
  description: 'Description',
  durationMinutes: 5
});
socket.on('debate_created', (data) => {
  console.log(data.debateId);
});
```

#### `join_debate`
Join a debate room
```javascript
socket.emit('join_debate', 'debate_123');
socket.on('role_assigned', (role) => {
  console.log(role); // 'debater_A', 'debater_B', or 'spectator'
});
```

#### `leave_debate`
Leave a debate room
```javascript
socket.emit('leave_debate', 'debate_123');
```

#### `send_message`
Send message/argument in debate
```javascript
socket.emit('send_message', {
  debateId: 'debate_123',
  message: {
    id: 'msg_456',
    text: 'My argument...',
    author: 'User Name',
    votes: 0
  }
});
socket.on('debate_messages_update', (messages) => {
  console.log(messages);
});
```

#### `vote_message`
Vote on a message (upvote/downvote)
```javascript
socket.emit('vote_message', {
  debateId: 'debate_123',
  messageId: 'msg_456',
  delta: 1  // 1 for upvote, -1 for downvote
});
```

#### `start_speech_to_text`
Start voice input
```javascript
socket.emit('start_speech_to_text', {
  debateId: 'debate_123'
});
socket.on('speech_ready', (data) => {
  console.log('Ready for audio input');
});
```

#### `send_audio_data`
Send audio samples
```javascript
socket.emit('send_audio_data', {
  debateId: 'debate_123',
  audioData: Int16Array(...)
});
```

#### `stop_speech_to_text`
Stop voice input
```javascript
socket.emit('stop_speech_to_text', {
  debateId: 'debate_123'
});
```

---

## Error Handling

All endpoints return errors in this format:

```json
{
  "success": false,
  "message": "Error description",
  "errors": [
    {
      "field": "email",
      "message": "Invalid email format"
    }
  ]
}
```

### HTTP Status Codes
- `200`: Success
- `201`: Created
- `400`: Bad Request (validation error)
- `401`: Unauthorized (token missing/invalid)
- `403`: Forbidden (insufficient permissions)
- `404`: Not Found
- `409`: Conflict (duplicate resource)
- `429`: Too Many Requests (rate limited)
- `500`: Internal Server Error

---

## Rate Limiting

- **General API**: 100 requests per 15 minutes
- **Auth Endpoints**: 5 requests per 15 minutes

Response when rate limited (429):
```json
{
  "success": false,
  "message": "Too many requests from this IP, please try again later."
}
```

---

## Security Best Practices

1. **Store JWT tokens securely**
   - Use httpOnly cookies in production
   - Never expose in localStorage for sensitive operations

2. **Password requirements**
   - Minimum 8 characters
   - At least 1 uppercase letter
   - At least 1 lowercase letter
   - At least 1 number

3. **CORS**
   - Frontend CORS must match `FRONTEND_URL` in backend `.env`

4. **Token expiry**
   - Default: 7 days
   - Verify tokens periodically on client side
   - Force re-login on token expiry

---

## Testing with cURL

```bash
# Sign up
curl -X POST http://localhost:5001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "password": "TestPass123"
  }'

# Login
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "TestPass123"
  }'

# Get profile (replace TOKEN)
curl -X GET http://localhost:5001/api/auth/me \
  -H "Authorization: Bearer TOKEN"

# Create debate (replace TOKEN)
curl -X POST http://localhost:5001/api/debates \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "AI Ethics",
    "description": "Is AI ethical?",
    "durationMinutes": 10
  }'

# Get debates
curl -X GET "http://localhost:5001/api/debates?status=pending&page=1&limit=20"

# Get leaderboard
curl -X GET http://localhost:5001/api/debates/leaderboard/all
```

---

**API Version**: 1.0  
**Last Updated**: May 26, 2024  
**Status**: Production Ready
