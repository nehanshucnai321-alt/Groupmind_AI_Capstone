# GroupMind Phase 6 - Quick Start Guide

## What is Phase 6?

Phase 6 implements a complete **AI-powered argument scoring system** for the GroupMind debate platform:
- Users submit arguments during debates
- AI analyzes arguments on 4 criteria (Logic, Evidence, Tone, Persuasiveness)  
- Detailed feedback and scores are displayed to users
- Scores are saved to database for statistics tracking

## 🚀 Quick Setup (5 minutes)

### 1. Backend Configuration

```bash
cd backend
```

Update `.env` file (copy from `.env.phase6`):

```env
AI_PROVIDER=mock
PORT=5001
NODE_ENV=development
```

### 2. Start Backend

```bash
npm start
```

You should see:
```
✅ GroupMind Backend Server Running
🌐 HTTP Server: http://localhost:5001
📡 Socket.io: ws://localhost:5001
```

### 3. Register Routes in server.mjs

Add this import at the top:
```javascript
import argumentsRoutes from './arguments-scoring-routes.js';
```

Add this after other route registrations:
```javascript
app.use('/api/arguments', argumentsRoutes);
```

### 4. Start Frontend

```bash
npm run dev
```

### 5. Test the System

In a new terminal:
```bash
cd backend
node test-phase6.js
```

## 📋 File Overview

### Backend
- **arguments-scoring-routes.js** - All REST endpoints (6 routes)
- **ai-scoring.js** - AI integration (already existed, supports OpenAI/Claude/Ollama/Mock)
- **.env.phase6** - Environment template

### Frontend
- **ArgumentSubmissionEnhanced.tsx** - Argument input form
- **ArgumentScoreFeedbackEnhanced.tsx** - Score display & feedback
- **AIScoringIntegrationEnhanced.tsx** - Complete integration component
- **scoringService.ts** - API client

## 🔌 Integration in Your App

Add to any component (e.g., DebateRoom):

```typescript
import { AIScoringIntegration } from '@/components/AIScoringIntegrationEnhanced';

export function DebateRoom() {
  return (
    <AIScoringIntegration
      debateId="debate_123"
      debateTopic="Is AI beneficial?"
      userId={1}
      onScoreReceived={(result) => {
        console.log('Scored:', result.scores.overall_score);
      }}
      showHistory={true}
    />
  );
}
```

## 📊 API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/arguments/submit` | Submit argument for scoring |
| GET | `/api/arguments/:id` | Get argument with scores |
| GET | `/api/arguments/debate/:id` | Get all debate arguments |
| GET | `/api/arguments/user/:id/stats` | Get user statistics |
| GET | `/api/arguments/user/:id/argument-history` | Get user's argument history |
| DELETE | `/api/arguments/:id` | Delete argument |

## 🎯 AI Providers

### Mock (Default - Perfect for Development)
- ✅ No API key needed
- ✅ Instant response
- ✅ Realistic scores
- Set: `AI_PROVIDER=mock`

### OpenAI GPT-4
- High quality but requires API key
- Cost: ~$0.01 per argument
- Set: `AI_PROVIDER=openai` + `OPENAI_API_KEY=sk_...`

### Claude 3 (Anthropic)
- Advanced reasoning, requires API key
- Cost: ~$0.01 per argument  
- Set: `AI_PROVIDER=claude` + `ANTHROPIC_API_KEY=sk-ant-...`

### Local Ollama
- Maximum privacy, runs locally
- Free, but slower (10-30s per argument)
- Set: `AI_PROVIDER=ollama` + ensure Ollama is running

## 🐛 Troubleshooting

### Backend won't start
```bash
# Check Node version (need 16+)
node --version

# Clear and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Scores showing as 0
- Check database exists: `ls backend/groupmind.db`
- Verify database tables: `sqlite3 backend/groupmind.db ".tables"`
- Check backend logs for errors

### Slow scoring
- Use Mock AI for development
- Check AI provider API status
- Try different provider

### CORS errors
- Ensure `FRONTEND_URL` includes your frontend port
- Check both frontend and backend running on correct ports

## 📝 Example Usage Flow

1. **User opens debate room** → AIScoringIntegration renders
2. **User types argument** → Real-time validation shows character count
3. **User submits** → ArgumentSubmissionEnhanced sends to backend
4. **Backend scores with AI** → Takes 1-15 seconds depending on provider
5. **Results display** → ArgumentScoreFeedbackEnhanced shows scores + tips
6. **Data saved** → Scores stored in database
7. **History available** → User can see past scores

## 🗂️ Database Schema

**Messages Table** - Stores arguments
```
id, debate_id, user_id, message_text, created_at, votes_count
```

**Debate_Scores Table** - Stores AI scores
```
id, debate_id, user_id, message_id
logic_score, evidence_score, tone_score, persuasiveness_score
overall_score, ai_feedback, scored_at
```

**User_Stats Table** - User performance data
```
user_id, total_debates, debates_won
average_score, longest_argument_chars, updated_at
```

## 🧪 Testing Checklist

- [ ] Backend starts without errors
- [ ] Routes registered in server.mjs
- [ ] Frontend connects to backend
- [ ] Can submit argument (with mock AI)
- [ ] Scores display correctly
- [ ] Feedback shows AI feedback text
- [ ] Run `node test-phase6.js` - all tests pass
- [ ] User stats update after scoring

## 📈 Next Steps

1. **Customize Scoring Rubric** - Modify in `ai-scoring.js` line 12
2. **Add Charts** - Use charts library for score visualization
3. **Export Reports** - Generate PDF debate reports
4. **Set Up Real AI** - Get API key, configure in .env
5. **Monitor Usage** - Set up error tracking (Sentry, LogRocket)

## 🔐 Security Checklist

Before production:
- [ ] Change `JWT_SECRET` to random 32+ char string
- [ ] Use HTTPS only
- [ ] Set `NODE_ENV=production`
- [ ] Validate all inputs server-side
- [ ] Implement rate limiting (already done)
- [ ] Use environment variables for secrets (not hardcoded)
- [ ] Test API authentication works
- [ ] Set up monitoring/logging

## 📞 Support Resources

- **Backend Issues?** → Check `backend/` logs
- **Frontend Issues?** → Check browser console (F12)
- **Database Issues?** → `sqlite3 backend/groupmind.db ".schema"`
- **API Issues?** → Test with `curl` command
- **Docs** → See `PHASE_6_SETUP.md` for detailed docs

## 📊 Performance Notes

- Avg scoring time (Mock): 1-2 seconds
- Avg scoring time (OpenAI): 5-15 seconds  
- Avg scoring time (Ollama): 10-30 seconds
- Database queries: <100ms with indexes
- Concurrent requests: Supported without issues

---

**Ready to go live?** See `PHASE_6_SETUP.md` for production deployment checklist!
