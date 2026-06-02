# GroupMind AI Debate Arena - Phase 6: AI Scoring Implementation Guide

## Overview
Phase 6 implements a complete argument submission and AI scoring system for the GroupMind debate platform. Users can submit arguments that are automatically scored by AI on Logic, Evidence, Tone, and Persuasiveness, with constructive feedback provided.

## Architecture

### Backend Components
- **Arguments Routes** (`arguments-scoring-routes.js`): RESTful API endpoints for argument submission and retrieval
- **AI Scoring Service** (`ai-scoring.js`): Multi-provider LLM integration with fallback support
- **Database Schema**: Enhanced to store scores, feedback, and user statistics

### Frontend Components
- **ArgumentSubmissionEnhanced.tsx**: User interface for submitting arguments
- **ArgumentScoreFeedbackEnhanced.tsx**: Visual display of AI scores and feedback
- **AIScoringIntegrationEnhanced.tsx**: Complete integration component combining submission and feedback
- **scoringService.ts**: API client for backend communication

## Setup Instructions

### 1. Backend Setup

#### Install Dependencies
```bash
cd backend
npm install
```

#### Environment Configuration
Create or update `.env` file:

```env
# Server Configuration
PORT=5001
NODE_ENV=development
DATABASE_URL=./groupmind.db

# AI Provider Selection (default: mock)
# Options: mock | openai | claude | ollama
AI_PROVIDER=mock

# OpenAI Configuration (if using OpenAI)
OPENAI_API_KEY=sk_test_...your_key_here...

# Anthropic/Claude Configuration (if using Claude)
ANTHROPIC_API_KEY=sk-ant-...your_key_here...

# Ollama Configuration (if using local Ollama)
OLLAMA_API_URL=http://localhost:11434
OLLAMA_MODEL=llama2

# Database
DATABASE_URL=./groupmind.db

# JWT Configuration
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=7d

# CORS
FRONTEND_URL=http://localhost:8081
```

#### Register Routes in server.mjs
```javascript
import argumentsRoutes from './arguments-scoring-routes.js';

// Add this after other route imports
app.use('/api/arguments', argumentsRoutes);
```

### 2. Frontend Setup

#### Update DebateRoom Component
Add the AI scoring integration to your debate room:

```typescript
import { AIScoringIntegration } from '@/components/AIScoringIntegrationEnhanced';

// Inside DebateRoom component
<AIScoringIntegration
  debateId={debateId}
  debateTopic={debate?.title}
  userId={userId}
  onScoreReceived={(result) => {
    // Handle score received
    console.log('Argument scored:', result);
  }}
  showHistory={true}
/>
```

#### Update Environment Variables
Create `.env` file in root:

```env
VITE_API_URL=http://localhost:5001/api
```

### 3. Database Schema Verification

The following tables should exist (automatically created on startup):

```sql
-- Main tables
users               -- User accounts
debates             -- Debate sessions
messages            -- Arguments/messages
debate_scores       -- AI-generated scores
user_stats          -- User performance statistics
debate_participants -- Participation tracking
message_votes       -- Voting records
```

## API Endpoints

### POST /api/arguments/submit
**Submit argument for AI scoring**

**Request:**
```json
{
  "debateId": "debate_123",
  "argumentText": "Your well-reasoned argument here...",
  "debateTopic": "Climate change policy",
  "aiProvider": "mock"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Argument submitted and scored successfully",
  "data": {
    "messageId": "msg_1234567890",
    "debateId": "debate_123",
    "userId": 1,
    "scores": {
      "logic_score": 78,
      "evidence_score": 82,
      "tone_score": 85,
      "persuasiveness_score": 75,
      "overall_score": 80,
      "feedback": "Strong argument with good evidence. Consider addressing counterarguments more directly."
    },
    "aiProvider": "mock",
    "timestamp": "2026-06-02T16:45:00Z"
  }
}
```

### GET /api/arguments/:id
**Get argument with scores**

### GET /api/arguments/debate/:debateId
**Get all arguments for a debate**

Query params:
- `page` (default: 1)
- `limit` (default: 20)
- `sortBy` (options: recent | score | votes)

### GET /api/arguments/user/:userId/argument-history
**Get user's argument history**

### GET /api/arguments/user/:userId/stats
**Get user statistics and top arguments**

### DELETE /api/arguments/:id
**Delete an argument (author or admin only)**

## AI Provider Configuration

### Mock AI (Testing - Default)
- ✅ No API key required
- ✅ Fast response (1-2 seconds)
- ✅ Perfect for development
- Uses heuristics to generate realistic scores

**Setup:** Set `AI_PROVIDER=mock` in .env

### OpenAI GPT-4
- High-quality scoring
- Requires OpenAI API key
- Moderate speed (5-15 seconds)
- ~$0.01-0.05 per argument

**Setup:**
1. Get API key from https://platform.openai.com/api-keys
2. Add to .env: `OPENAI_API_KEY=sk_test_...`
3. Set `AI_PROVIDER=openai`

### Claude 3 (Anthropic)
- Advanced reasoning capabilities
- Requires Anthropic API key
- Moderate speed (5-15 seconds)
- ~$0.01-0.03 per argument

**Setup:**
1. Get API key from https://console.anthropic.com/
2. Add to .env: `ANTHROPIC_API_KEY=sk-ant-...`
3. Set `AI_PROVIDER=claude`

### Local Ollama
- Maximum privacy (runs locally)
- Requires Ollama installed: https://ollama.ai
- Slower speed (10-30 seconds)
- Free (runs on your machine)

**Setup:**
1. Install Ollama
2. Run model: `ollama run llama2`
3. Set in .env:
   ```env
   AI_PROVIDER=ollama
   OLLAMA_API_URL=http://localhost:11434
   OLLAMA_MODEL=llama2
   ```

## Error Handling

### API Errors
The scoring service handles common errors gracefully:

```javascript
{
  "success": false,
  "message": "Error description",
  "details": "Additional context"
}
```

### Frontend Error Handling
```typescript
try {
  const result = await submitArgument(debateId, text, topic);
  // Handle success
} catch (error) {
  if (error instanceof ScoringError) {
    console.log(error.status);  // HTTP status code
    console.log(error.details); // Additional info
  }
}
```

### Common Issues

**Issue:** "OPENAI_API_KEY not configured"
- **Solution:** Add API key to .env file

**Issue:** "Ollama API error"
- **Solution:** Ensure Ollama is running (`ollama serve`)

**Issue:** "AI scoring request timed out"
- **Solution:** Increase timeout or switch to mock provider for testing

**Issue:** Invalid database
- **Solution:** Delete `groupmind.db` and restart server to recreate

## Testing

### Manual Testing
1. Start backend: `cd backend && npm start`
2. Start frontend: `npm run dev`
3. Create/join a debate
4. Submit an argument
5. Verify score display

### API Testing
```bash
# Test argument submission
curl -X POST http://localhost:5001/api/arguments/submit \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "debateId": "debate_123",
    "argumentText": "This is a test argument with sufficient length.",
    "debateTopic": "Test Topic",
    "aiProvider": "mock"
  }'

# Get user stats
curl http://localhost:5001/api/arguments/user/1/stats
```

## Performance Optimization

### Database Indexing
Queries are optimized with indexes on:
- `debates.status`
- `messages.debate_id`
- `debate_scores.debate_id`
- `debate_scores.overall_score`

### Response Caching
Future enhancement: Implement Redis caching for:
- User statistics
- Debate argument lists
- Top-scoring arguments

### Batch Operations
The system supports concurrent scoring requests without bottlenecks.

## Monitoring & Logging

### Backend Logs
Look for these log messages:
```
🔄 Scoring argument with mock...      # Scoring started
✅ Scoring completed for argument...  # Scoring successful
❌ Scoring error: ...                 # Scoring failed
✅ Scores saved for message...        # Saved to database
```

### Error Tracking
Set up monitoring for:
- Failed scoring requests
- Database write errors
- API timeout errors

## Production Deployment

### Before Going Live

1. **Environment Variables**
   ```env
   NODE_ENV=production
   AI_PROVIDER=openai  # or claude/ollama
   JWT_SECRET=secure-random-key-min-32-chars
   CORS_ORIGIN=your-domain.com
   ```

2. **Database**
   - Use production SQLite or migrate to PostgreSQL
   - Enable backups
   - Run migrations

3. **Rate Limiting**
   - Currently set to 1000 req/15min for development
   - Update for production: `max: 100` (adjust as needed)

4. **Security**
   - Enable HTTPS
   - Validate all inputs
   - Implement CSRF protection
   - Use environment variables for secrets

5. **Monitoring**
   - Set up error tracking (Sentry, LogRocket)
   - Monitor API response times
   - Track scoring provider usage

## Troubleshooting

### Scores show as 0
- Check database tables exist
- Verify AI provider is configured
- Check backend logs for errors

### Feedback not displaying
- Verify feedback field exists in database
- Check AI response format
- Review browser console for errors

### Slow scoring
- Switch to Mock AI for development
- Check AI provider API status
- Monitor database query performance

## Future Enhancements

1. **Real-time Updates**: WebSocket integration for live score updates
2. **Score History**: Track score trends over time
3. **Comparative Analysis**: Compare user performance
4. **AI Customization**: Industry-specific scoring rubrics
5. **Batch Scoring**: Score multiple arguments simultaneously
6. **Export Features**: Generate debate reports with scores

## Support

For issues or questions:
1. Check this documentation
2. Review backend logs
3. Test with Mock AI provider first
4. Check API response format
5. Verify database schema

## File Structure

```
backend/
├── arguments-scoring-routes.js     # API endpoints
├── ai-scoring.js                   # AI integration
├── auth.js                         # Authentication
├── db.js                           # Database setup
└── server.mjs                      # Main server

src/
├── components/
│   ├── ArgumentSubmissionEnhanced.tsx      # Submission UI
│   ├── ArgumentScoreFeedbackEnhanced.tsx   # Feedback display
│   └── AIScoringIntegrationEnhanced.tsx    # Integration component
├── lib/
│   ├── scoringService.ts          # API client
│   └── authService.ts             # Auth client
└── hooks/
    └── use-toast.ts               # Toast notifications
```

## Code Examples

### Using in a React Component

```typescript
import { AIScoringIntegration } from '@/components/AIScoringIntegrationEnhanced';

export function MyDebateRoom() {
  return (
    <AIScoringIntegration
      debateId="debate_123"
      debateTopic="Is AI beneficial?"
      userId={1}
      onScoreReceived={(result) => {
        console.log(`Argument scored: ${result.scores.overall_score}/100`);
        // Update parent state
      }}
      showHistory={true}
    />
  );
}
```

### Direct API Usage

```typescript
import { submitArgument, ScoringError } from '@/lib/scoringService';

async function handleArgumentSubmit(text) {
  try {
    const result = await submitArgument(
      'debate_123',
      text,
      'Topic name',
      'mock'  // AI provider
    );
    console.log('Scores:', result.scores);
  } catch (error) {
    if (error instanceof ScoringError) {
      console.error(`Error: ${error.message}`);
    }
  }
}
```

---

**Version:** 1.0  
**Last Updated:** June 2, 2026  
**Status:** Production Ready
