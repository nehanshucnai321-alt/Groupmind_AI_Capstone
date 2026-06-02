# Phase 6: Developer Reference Guide

## 📁 File Locations & Purposes

### Backend Services

#### 1. **backend/ai-scoring.js** (350+ lines)
**Purpose**: AI integration service that handles scoring logic

**Key Exports**:
- `getScoringSystemPrompt()` - Returns system prompt with scoring rubric
- `scoreArgument(text, topic, provider)` - Main scoring function
- `validateAIResponse(response)` - Response validation
- `parseAIResponse(text)` - JSON parsing with error handling

**Usage Example**:
```javascript
import { scoreArgument } from './ai-scoring.js';

const scores = await scoreArgument(
  argumentText,
  debateTopic,
  'openai'
);
// Returns: { logic_score, evidence_score, tone_score, persuasiveness_score, overall_score, feedback }
```

**Supported Providers**:
- `mock` - Synthetic scores (0 latency, always works)
- `openai` - GPT-4 via OpenAI API
- `claude` - Claude 3 via Anthropic API
- `ollama` - Local LLM via Ollama

#### 2. **backend/arguments-routes.js** (400+ lines)
**Purpose**: Express.js routes for argument submission and score retrieval

**Endpoints**:
```
POST   /api/arguments/submit          - Submit argument for scoring
GET    /api/arguments/:argumentId     - Get single argument + scores
GET    /api/debates/:debateId/scores  - Get all scores in debate
GET    /api/users/:userId/scores      - Get user's score history
```

**Request Validation**:
- Argument length: 10-5000 characters
- Required fields: debateId, argumentText
- Optional fields: debateTopic, aiProvider
- All requests require Bearer token authentication

**Database Operations**:
- Creates message record in `messages` table
- Stores scores in `debate_scores` table
- Associates scores with user, debate, and message

### Frontend Components

#### 3. **src/components/ArgumentSubmission.tsx** (250+ lines)
**Purpose**: UI for submitting debate arguments

**Props**:
```typescript
interface ArgumentSubmissionProps {
  debateId: string;                    // Required: Debate ID
  debateTopic: string;                 // Required: For AI context
  onArgumentSubmitted?: (data) => void; // Optional: Callback after submission
  isLoading?: boolean;                  // Optional: Loading state
}
```

**Features**:
- Real-time character counter (10-5000 limit)
- AI provider selector dropdown
- Form validation with error display
- Loading spinner during submission
- Toast notifications for success/error
- Auto-clear form after success

**Key State**:
```typescript
- argumentText: string           // User's argument
- aiProvider: string             // Selected AI provider
- isSubmitting: boolean          // Loading state
- error: string | null           // Error message
- charCount: number              // Character counter
```

**Usage in Parent Component**:
```typescript
import { ArgumentSubmission } from '@/components/ArgumentSubmission';

<ArgumentSubmission
  debateId="debate_xxx"
  debateTopic="Is AI beneficial?"
  onArgumentSubmitted={(data) => {
    // Handle scores: data.overall_score, data.feedback, etc.
    setScores(data);
  }}
/>
```

#### 4. **src/components/ArgumentScoreFeedback.tsx** (300+ lines)
**Purpose**: Display AI-generated scores and constructive feedback

**Props**:
```typescript
interface ArgumentScoreFeedbackProps {
  scores: {
    logic_score: number;
    evidence_score: number;
    tone_score: number;
    persuasiveness_score: number;
    overall_score: number;
    feedback: string;
  };
  isLoading?: boolean;
  aiProvider?: string;
  timestamp?: string;
}
```

**Display Elements**:
- Overall score gauge (0-100 with color coding)
- 4 dimension progress bars
- Comparison with averages
- Constructive feedback section
- Performance indicators
- Responsive card layout

**Score Color Scheme**:
- 0-40: Red (needs improvement)
- 40-60: Yellow (satisfactory)
- 60-80: Light Green (good)
- 80-100: Green (excellent)

**Usage in Parent Component**:
```typescript
import { ArgumentScoreFeedback } from '@/components/ArgumentScoreFeedback';

<ArgumentScoreFeedback
  scores={submittedArgument}
  isLoading={false}
  aiProvider="openai"
  timestamp={new Date().toISOString()}
/>
```

### Database Schema

#### 5. **debate_scores Table**
```sql
CREATE TABLE debate_scores (
  id TEXT PRIMARY KEY,                -- Unique score ID
  debate_id TEXT NOT NULL,            -- Link to debate
  user_id INTEGER NOT NULL,           -- Link to user
  message_id TEXT,                    -- Link to message/argument
  argument_type TEXT DEFAULT 'text',  -- Type: 'text', 'speech'
  logic_score INTEGER,                -- 0-100: Logic clarity
  evidence_score INTEGER,             -- 0-100: Evidence quality
  tone_score INTEGER,                 -- 0-100: Tone/professionalism
  persuasiveness_score INTEGER,       -- 0-100: Persuasiveness
  overall_score INTEGER,              -- 0-100: Weighted average
  feedback TEXT,                      -- AI's constructive feedback
  ai_provider TEXT DEFAULT 'mock',    -- Which AI generated score
  created_at TIMESTAMP,               -- When score created
  updated_at TIMESTAMP                -- When last updated
);
```

---

## 🔧 Configuration

### Environment Variables

**In `.env` file at project root**:
```env
# Required
AI_PROVIDER=mock                          # mock | openai | claude | ollama

# Optional: For OpenAI
OPENAI_API_KEY=sk-your-api-key-here      # OpenAI API key

# Optional: For Claude
ANTHROPIC_API_KEY=sk-ant-your-key-here   # Anthropic API key

# Optional: For Ollama
OLLAMA_API_URL=http://localhost:11434    # Local Ollama endpoint

# Optional: General
NODE_ENV=development                      # development | production
PORT=5001                                 # Backend port
FRONTEND_URL=http://localhost:8081       # Frontend URL for CORS
```

### Frontend Env Variables

**In `src/vite-env.d.ts`**:
```typescript
interface ImportMetaEnv {
  readonly VITE_API_URL: string;  // Backend API URL
}
```

Used in components as:
```typescript
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
```

---

## 💻 Integration Examples

### Example 1: Basic Argument Submission
```typescript
import { ArgumentSubmission } from '@/components/ArgumentSubmission';
import { ArgumentScoreFeedback } from '@/components/ArgumentScoreFeedback';
import { useState } from 'react';

export function DebateRoom() {
  const [scores, setScores] = useState(null);

  return (
    <div className="space-y-6">
      <ArgumentSubmission
        debateId="debate_123"
        debateTopic="Technology and Society"
        onArgumentSubmitted={setScores}
      />
      
      {scores && (
        <ArgumentScoreFeedback scores={scores} aiProvider="mock" />
      )}
    </div>
  );
}
```

### Example 2: API Direct Call
```typescript
async function submitArgument(debateId, text, provider = 'mock') {
  const token = localStorage.getItem('authToken');
  
  const response = await fetch('http://localhost:5001/api/arguments/submit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      debateId,
      argumentText: text,
      aiProvider: provider
    })
  });

  const data = await response.json();
  if (data.success) {
    console.log('Overall Score:', data.data.overall_score);
    console.log('Feedback:', data.data.feedback);
  }
}
```

### Example 3: Fetching Score History
```typescript
async function getUserScores(userId) {
  const token = localStorage.getItem('authToken');
  
  const response = await fetch(
    `http://localhost:5001/api/users/${userId}/scores`,
    {
      headers: { 'Authorization': `Bearer ${token}` }
    }
  );

  const data = await response.json();
  return data.data.scores;  // Array of score objects
}
```

---

## 🧪 Testing Checklist

### Manual Testing
- [ ] Submit argument via UI
- [ ] Verify scores display correctly
- [ ] Check feedback is readable
- [ ] Test character counter validation
- [ ] Verify error messages for invalid input
- [ ] Test on mobile viewport
- [ ] Check loading spinner appears
- [ ] Verify toast notifications work

### API Testing
```bash
# Test with curl
curl -X POST http://localhost:5001/api/arguments/submit \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "debateId": "debate_123",
    "argumentText": "Long argument here...",
    "aiProvider": "mock"
  }'

# Test scoring with different providers
# - Change aiProvider to: mock, openai, claude, ollama
```

### Database Testing
```bash
sqlite3 backend/groupmind.db

# View latest scores
SELECT * FROM debate_scores ORDER BY created_at DESC LIMIT 5;

# Check score calculations
SELECT 
  overall_score,
  (logic_score * 0.30 + evidence_score * 0.30 + 
   tone_score * 0.20 + persuasiveness_score * 0.20) as calculated
FROM debate_scores;

# Count arguments by provider
SELECT ai_provider, COUNT(*) FROM debate_scores GROUP BY ai_provider;
```

---

## 🐛 Common Issues & Solutions

| Issue | Cause | Solution |
|-------|-------|----------|
| "AI API timeout" | Provider slow/unavailable | Falls back to mock automatically |
| Scores not saved | DB error | Check debate_scores table exists |
| Frontend shows 404 | API endpoint not registered | Verify arguments-routes.js imported in server.mjs |
| Character counter stuck | State not updating | Check textarea onChange handler |
| Token invalid | Expired or malformed | Re-authenticate user |
| Slow scoring | Network latency | Use mock provider for testing |

---

## 📊 Performance Monitoring

### Response Times (ms)
```
Mock Provider:      100-500ms
OpenAI:            8,000-12,000ms
Claude:           10,000-15,000ms
Ollama:             2,000-5,000ms (depends on local hardware)
```

### Database Queries
```javascript
// Index suggestions (already created in db.js):
CREATE INDEX idx_debate_scores_debate_id ON debate_scores(debate_id);
CREATE INDEX idx_debate_scores_user_id ON debate_scores(user_id);
CREATE INDEX idx_debate_scores_created_at ON debate_scores(created_at);
```

---

## 🔐 Security Considerations

✅ **Implemented**:
- Bearer token authentication on all endpoints
- Input validation (character length, type checking)
- SQL injection prevention (parameterized queries)
- CORS enabled for frontend origin only
- Rate limiting ready in express setup
- User permission verification (debate participation check)

⚠️ **For Production**:
- Set API keys in secure environment variables
- Use HTTPS only
- Implement rate limiting per IP/user
- Add request logging
- Monitor API costs (OpenAI/Claude)
- Use connection pooling for database
- Enable database encryption
- Set up backup strategy

---

## 📚 Dependencies

### Backend
```json
{
  "express": "^4.18.x",
  "express-validator": "^7.0.x",
  "openai": "^4.x",
  "@anthropic-ai/sdk": "^0.x",
  "sqlite3": "^5.x",
  "jsonwebtoken": "^9.x"
}
```

### Frontend
```json
{
  "react": "^19.x",
  "react-dom": "^19.x",
  "lucide-react": "latest",
  "@radix-ui/react-progress": "latest",
  "shadcn/ui": "components"
}
```

---

## 🚀 Deployment

### Local Development
```bash
# Terminal 1
cd backend && npm start

# Terminal 2
npm run dev
```

### Production Build
```bash
npm run build        # Creates dist/ directory
npm run preview      # Test production build locally
```

### Production Deployment
```bash
# Set environment variables
export AI_PROVIDER=openai
export OPENAI_API_KEY=sk-...
export NODE_ENV=production

# Start backend
node backend/server.mjs

# Serve frontend
npm run preview
```

---

## 📞 Quick Reference Commands

```bash
# View latest scores
sqlite3 backend/groupmind.db "SELECT * FROM debate_scores ORDER BY created_at DESC LIMIT 5;"

# Check database tables
sqlite3 backend/groupmind.db ".tables"

# Reset all scores (development only!)
sqlite3 backend/groupmind.db "DELETE FROM debate_scores;"

# View AI provider usage stats
sqlite3 backend/groupmind.db "SELECT ai_provider, COUNT(*) as count, AVG(overall_score) as avg_score FROM debate_scores GROUP BY ai_provider;"

# Start backend with debug logging
DEBUG=* npm start

# Test API endpoint
curl http://localhost:5001/api/debates/debate_123/scores -H "Authorization: Bearer YOUR_TOKEN"
```

---

**Last Updated**: June 2, 2026  
**Maintainer**: Engineering Team  
**Version**: 1.0
