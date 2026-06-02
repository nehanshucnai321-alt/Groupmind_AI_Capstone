# Phase 6: Quick Start & Testing Guide

## 🚀 Quick Start (5 Minutes)

### Prerequisites
- Node.js 18+ (for built-in fetch API)
- Backend running: `npm start` (from backend directory)
- Frontend running: `npm run dev` (from root directory)

### Step 1: Start the Servers

**Terminal 1 - Backend:**
```bash
cd backend
npm start
# Output: ✅ Server running on http://localhost:5001
```

**Terminal 2 - Frontend:**
```bash
npm run dev
# Output: ➜ Local: http://localhost:8080
```

### Step 2: Test Mock Scoring (Instant)

**Browser:**
```
1. Go to http://localhost:8080
2. Click "Sign Up"
3. Create account: name=TestUser, email=test@example.com, password=TestPass123
4. Click "Create Debate"
5. Fill in: Title="AI vs Humans", Description="Is AI intelligent?"
6. Click Create
7. Click "Join as Debater A"
8. You should see the debate room
9. Paste the AIScoringIntegration component or use the argument submission area
10. Type an argument (e.g., "AI systems have surpassed humans in many tasks...")
11. Select "Mock AI (Testing)" as provider
12. Click "Submit for AI Scoring"
13. Within 1-2 seconds, you should see scores: Logic, Evidence, Tone, Persuasiveness
```

### Step 3: Verify Database

```bash
# Open another terminal
sqlite3 backend/groupmind.db

# Check if messages were created
sqlite> SELECT COUNT(*) FROM messages;

# Check if scores were created
sqlite> SELECT * FROM debate_scores;

# See the score details
sqlite> SELECT u.name, ds.overall_score, ds.ai_feedback 
        FROM debate_scores ds 
        JOIN users u ON ds.user_id = u.id;

# Exit
sqlite> .quit
```

---

## 📋 Detailed Testing Checklist

### Backend Testing

#### Test 1: Health Check
```bash
curl http://localhost:5001/health
# Expected: 200 OK with "Server is running"
```

#### Test 2: Create Test User
```bash
TOKEN_RESPONSE=$(curl -s -X POST http://localhost:5001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "testuser@example.com",
    "password": "TestPass123"
  }')

echo $TOKEN_RESPONSE | jq '.data.token'
# Save this token as $TOKEN
```

#### Test 3: Create Debate
```bash
DEBATE=$(curl -s -X POST http://localhost:5001/api/debates \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "AI vs Human Intelligence",
    "description": "Can AI ever surpass human intelligence?",
    "durationMinutes": 10
  }')

echo $DEBATE | jq '.data.id'
# Save this ID as $DEBATE_ID
```

#### Test 4: Join Debate
```bash
curl -s -X POST http://localhost:5001/api/debates/$DEBATE_ID/join \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"role": "debater_A"}'
```

#### Test 5: Submit Argument for Scoring
```bash
SUBMISSION=$(curl -s -X POST http://localhost:5001/api/arguments/submit \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "debateId": "'$DEBATE_ID'",
    "argumentText": "Artificial intelligence has demonstrated remarkable capabilities in pattern recognition, data analysis, and complex problem-solving. Modern AI systems can process information at scales and speeds far exceeding human capability. For example, AlphaGo defeated the world Go champion, and GPT models show exceptional performance on reasoning tasks. However, AI lacks genuine understanding and consciousness. The question is not whether AI is intelligent, but in what specific domains it surpasses or complements human intelligence.",
    "debateTopic": "AI vs Human Intelligence",
    "aiProvider": "mock"
  }')

echo $SUBMISSION | jq '.'
# Should show success: true and scores object
```

#### Test 6: Get Argument with Scores
```bash
MESSAGE_ID=$(echo $SUBMISSION | jq -r '.data.messageId')

curl -s http://localhost:5001/api/arguments/$MESSAGE_ID | jq '.'
```

#### Test 7: Get All Debate Scores
```bash
curl -s "http://localhost:5001/api/arguments/debate/$DEBATE_ID?page=1&limit=20" | jq '.'
# Should show all arguments and their scores for this debate
```

#### Test 8: Get User Score History
```bash
USER_ID=$(echo $TOKEN_RESPONSE | jq -r '.data.userId')

curl -s http://localhost:5001/api/arguments/user/$USER_ID/scores | jq '.'
# Should show user's total stats and top arguments
```

---

### Frontend Testing

#### Visual Test 1: Argument Submission Form
- [ ] Component loads without errors
- [ ] Character counter shows 0/5000
- [ ] Submit button is disabled initially
- [ ] "Too short" warning shows after typing 5+ chars
- [ ] Minimum 10 chars required message displays correctly

#### Visual Test 2: AI Provider Selection
- [ ] Dropdown shows all 4 providers
- [ ] Mock AI is selected by default
- [ ] Descriptions display correctly
- [ ] Can change provider before submit

#### Visual Test 3: Score Display
- [ ] Overall score shows large and centered
- [ ] Score interpretation badge displays (Excellent/Good/Fair/Needs Improvement)
- [ ] Four score categories display: Logic, Evidence, Tone, Persuasiveness
- [ ] Progress bars show visual representation
- [ ] Feedback text displays in a highlighted box

#### Visual Test 4: Improvements Tab
- [ ] Shows tips for each score category
- [ ] Tips are specific and actionable
- [ ] Best practices section is helpful

#### Visual Test 5: Leaderboard
- [ ] Sorted by highest score first
- [ ] Shows top 5 arguments
- [ ] Displays user name and score
- [ ] Shows all 4 score components (L/E/T/P)
- [ ] Rank badges show (🥇🥈🥉 for top 3)

#### Visual Test 6: Responsive Design
- [ ] Works on desktop (1920px)
- [ ] Works on tablet (768px)
- [ ] Works on mobile (375px)
- [ ] No horizontal scrolling

---

## 🧪 Advanced Testing Scenarios

### Test A: Error Handling

#### Argument Too Short
```bash
curl -X POST http://localhost:5001/api/arguments/submit \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "debateId": "'$DEBATE_ID'",
    "argumentText": "Too short"
  }'
# Expected: 400 Bad Request - "Argument must be 10-5000 characters"
```

#### Argument Too Long
```bash
LONG_TEXT=$(python3 -c 'print("a" * 5001)')

curl -X POST http://localhost:5001/api/arguments/submit \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "debateId": "'$DEBATE_ID'",
    "argumentText": "'$LONG_TEXT'"
  }'
# Expected: 400 Bad Request - "Argument exceeds maximum length"
```

#### Invalid Debate ID
```bash
curl -X POST http://localhost:5001/api/arguments/submit \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "debateId": "nonexistent",
    "argumentText": "This is a very long argument that exceeds the minimum length requirement and should trigger a proper error response."
  }'
# Expected: 404 Not Found - "Debate not found"
```

#### Not Authenticated
```bash
curl -X POST http://localhost:5001/api/arguments/submit \
  -H "Content-Type: application/json" \
  -d '{
    "debateId": "'$DEBATE_ID'",
    "argumentText": "This is a very long argument that should fail because there is no token"
  }'
# Expected: 401 Unauthorized
```

#### Not a Participant
```bash
# Create second user
USER2=$(curl -s -X POST http://localhost:5001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "User Two",
    "email": "user2@example.com",
    "password": "TestPass456"
  }')

TOKEN2=$(echo $USER2 | jq -r '.data.token')

# Try to submit to a debate they didn't join
curl -X POST http://localhost:5001/api/arguments/submit \
  -H "Authorization: Bearer $TOKEN2" \
  -H "Content-Type: application/json" \
  -d '{
    "debateId": "'$DEBATE_ID'",
    "argumentText": "This is a very long argument by a user who is not a participant in this debate"
  }'
# Expected: 403 Forbidden - "You are not a participant in this debate"
```

### Test B: Performance

#### Load Testing with Multiple Arguments
```bash
for i in {1..5}; do
  echo "Submitting argument $i..."
  curl -s -X POST http://localhost:5001/api/arguments/submit \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
      "debateId": "'$DEBATE_ID'",
      "argumentText": "Argument '$i': This is a comprehensive argument about the topic. It includes multiple points and covers various aspects of the debate. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
      "aiProvider": "mock"
    }' | jq '.data.scores.overall_score'
  sleep 2  # Wait 2 seconds between submissions
done

# Check if all scores are stored
curl -s http://localhost:5001/api/arguments/debate/$DEBATE_ID | jq '.data | length'
# Should show 5
```

### Test C: Data Integrity

#### Verify Score Storage
```bash
sqlite3 backend/groupmind.db

# Check scores are in correct range (0-100)
SELECT overall_score FROM debate_scores 
WHERE overall_score < 0 OR overall_score > 100;
# Should return no results

# Check all required fields are populated
SELECT * FROM debate_scores WHERE ai_feedback IS NULL;
# Should return no results

# Verify foreign key relationships
SELECT COUNT(*) FROM debate_scores WHERE user_id NOT IN (SELECT id FROM users);
# Should return 0 (all users exist)

SELECT COUNT(*) FROM debate_scores WHERE debate_id NOT IN (SELECT id FROM debates);
# Should return 0 (all debates exist)
```

---

## 📊 Expected Results

### Mock AI Scoring Output Example
```json
{
  "success": true,
  "data": {
    "messageId": "msg_1717349400123_abc123",
    "debateId": "debate_1717349389234_def456",
    "userId": 1,
    "argumentText": "Artificial intelligence has demonstrated remarkable capabilities...",
    "scores": {
      "logic_score": 82,
      "evidence_score": 75,
      "tone_score": 88,
      "persuasiveness_score": 85,
      "overall_score": 82,
      "feedback": "Well-articulated position with good supporting details. The structure makes your point easy to follow."
    },
    "aiProvider": "mock",
    "timestamp": "2024-06-02T15:30:00.000Z"
  }
}
```

### Leaderboard Output Example
```json
{
  "success": true,
  "data": [
    {
      "messageId": "msg_1",
      "userId": 1,
      "userName": "Test User",
      "argumentText": "AI has demonstrated...",
      "overall_score": 85,
      "logic_score": 85,
      "evidence_score": 78,
      "tone_score": 92,
      "persuasiveness_score": 88,
      "ai_feedback": "Strong argument...",
      "scoredAt": "2024-06-02T15:30:00Z"
    }
  ]
}
```

---

## 🔧 Debugging

### Enable Verbose Logging

**Backend:**
```bash
# Add this to ai-scoring.js:
console.log('🔄 Scoring argument with', aiProvider, '...');
console.log('📝 Argument text:', argumentText.substring(0, 100), '...');
console.log('✅ Score result:', response);

# Then run with:
npm run dev  # nodemon shows console.log output
```

**Frontend:**
```javascript
// In browser console:
localStorage.getItem('authToken')                 // Check token exists
localStorage.getItem('currentUser')               // Check user data
fetch('http://localhost:5001/api/health')
  .then(r => r.json())
  .then(d => console.log('Backend:', d))         // Verify backend connection
```

### Common Issues & Fixes

| Problem | Solution |
|---------|----------|
| "Database locked" | Restart backend server |
| "Cannot find module node-fetch" | Use Node 18+ (has built-in fetch) |
| Scores not appearing | Check browser console for errors |
| CORS errors | Verify FRONTEND_URL in backend/.env |
| AI scoring times out | Switch to Mock AI for testing |
| Leaderboard shows empty | Submit more arguments first |

---

## ✅ Verification Checklist

Run this to confirm Phase 6 is working:

```bash
# 1. Backend running?
curl -s http://localhost:5001/health | jq '.message'
# Expected: "Server is running"

# 2. Database exists?
ls -lh backend/groupmind.db
# Expected: File exists with size > 0

# 3. Tables created?
sqlite3 backend/groupmind.db "SELECT COUNT(*) FROM debate_scores;"
# Expected: number >= 0

# 4. Frontend loads?
curl -s http://localhost:8080 | head -20 | grep -i "groupmind"
# Expected: some HTML output

# 5. API accessible?
curl -s http://localhost:5001/api | jq '.message'
# Expected: "GroupMind API v1"
```

All passing? ✅ **Phase 6 is ready!**

---

## 📱 Frontend Integration

To use Phase 6 components in your DebateRoom:

```typescript
// src/components/DebateRoom.tsx
import AIScoringIntegration from './AIScoringIntegration';

export const DebateRoom = () => {
  const { debateId, debateTopic } = useParams();
  
  return (
    <div className="debate-room">
      {/* ... existing debate content ... */}
      
      {/* Add Phase 6 scoring */}
      <AIScoringIntegration
        debateId={debateId}
        debateTopic={debateTopic}
        userId={currentUser.id}
      />
    </div>
  );
};
```

---

## 🎯 Success Criteria

Phase 6 is complete when:

- ✅ Users can submit arguments (10-5000 characters)
- ✅ AI scores appear within 2 seconds (Mock) or 30 seconds (Real AI)
- ✅ Scores show all 4 categories + overall score + feedback
- ✅ Leaderboard displays top arguments
- ✅ User score history tracked
- ✅ Error handling works for invalid inputs
- ✅ All scores stored in database with correct relationships
- ✅ Frontend is responsive and visually appealing
- ✅ No console errors or warnings

