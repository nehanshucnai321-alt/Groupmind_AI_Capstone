# 🚀 GroupMind - Quick Reference Card

## Start Development (3 Steps)

```bash
# Step 1: Install dependencies
cd /Users/owner/Projects/GroupMind_AI_Daksh/Groupmind_AI
npm install && cd backend && npm install && cd ..

# Step 2: Setup environment (already done - check backend/.env)
cat backend/.env.example  # Review default config

# Step 3: Start services in 3 terminals
# Terminal 1 - Backend
cd backend && npm run dev

# Terminal 2 - Frontend  
npm run dev

# Terminal 3 - FastAPI (optional)
python -m uvicorn fastapi_live_transcribe:app --reload --port 8000

# Open browser at: http://localhost:8080
```

---

## URLs

| Service | URL | Status |
|---------|-----|--------|
| Frontend | http://localhost:8080 | Running on port 8080 |
| Backend API | http://localhost:5001/api | REST endpoints |
| Socket.io | ws://localhost:5001 | Real-time events |
| Health Check | http://localhost:5001/health | Verify running |
| FastAPI | http://localhost:8000 | Optional speech service |

---

## Test Credentials

```json
{
  "email": "test@example.com",
  "password": "TestPass123"
}
```

**Password Requirements**: 8+ chars, uppercase, lowercase, number

---

## Quick API Tests

```bash
# 1. Sign up
curl -X POST http://localhost:5001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"John","email":"john@test.com","password":"TestPass123"}'

# 2. Login (copy token from response)
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@test.com","password":"TestPass123"}'

# 3. Get profile (replace TOKEN)
curl -X GET http://localhost:5001/api/auth/me \
  -H "Authorization: Bearer TOKEN"

# 4. Create debate
curl -X POST http://localhost:5001/api/debates \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"AI Ethics","durationMinutes":10}'

# 5. Get all debates
curl -X GET http://localhost:5001/api/debates

# 6. Get leaderboard
curl -X GET http://localhost:5001/api/debates/leaderboard/all
```

---

## File Locations

```
├── Frontend
│   ├── src/App.tsx                    (Main app, auth flow)
│   ├── src/lib/authService.ts         (API calls with JWT)
│   └── src/components/                (UI components)
│
├── Backend
│   ├── server.cjs                     (Express + Socket.io server)
│   ├── auth.js                        (JWT & password utilities)
│   ├── auth-routes.js                 (Auth endpoints)
│   ├── debates-routes.js              (Debate endpoints)
│   ├── db.js                          (Database & schema)
│   ├── package.json                   (Dependencies)
│   ├── .env                           (Configuration)
│   └── groupmind.db                   (SQLite database)
│
├── Documentation
│   ├── SETUP.md                       (Installation guide)
│   ├── API.md                         (API reference)
│   └── IMPLEMENTATION_SUMMARY.md      (Overview)
```

---

## Environment Configuration

**Backend `.env` Key Variables:**

```env
NODE_ENV=development              # development or production
PORT=5001                         # Backend port
JWT_SECRET=<32-char-key>         # Change this! Min 32 chars
JWT_EXPIRES_IN=7d                # Token expiry
FRONTEND_URL=http://localhost:8080
DATABASE_URL=./groupmind.db
CORS_ORIGIN=http://localhost:8080
```

---

## Authentication Flow

```
User Input → Validation → Hashing → Database → JWT Token → LocalStorage
                                                       ↑
                                          Each API call includes token
```

---

## Database Tables

| Table | Purpose | Rows |
|-------|---------|------|
| users | User accounts & auth | 1,000s |
| debates | Debate rooms | 10,000s |
| messages | Arguments & replies | 100,000s |
| debate_scores | AI scoring results | 100,000s |
| user_stats | User statistics | 1,000s |
| debate_participants | Who joined debates | 100,000s |
| message_votes | Vote history | 1,000,000s |

---

## Common Issues & Fixes

| Issue | Fix |
|-------|-----|
| Port 5001 in use | `lsof -iTCP:5001` then `kill -9 PID` |
| Database locked | `rm backend/groupmind.db` then restart |
| CORS error | Update `FRONTEND_URL` in `.env` |
| Token error | Logout and login again |
| npm install fails | Delete `node_modules` and `npm install` |
| Dependencies mismatch | Run `npm ci` instead of `npm install` |

---

## Key Security Features

✅ bcryptjs password hashing (10 rounds)  
✅ JWT tokens with 7-day expiry  
✅ Input validation on all fields  
✅ Rate limiting (100 req/15min)  
✅ CORS restricted to frontend  
✅ Helmet security headers  
✅ No sensitive data in localStorage  
✅ Parameterized database queries  

---

## Monitoring & Debugging

```bash
# Watch backend logs
tail -f backend/groupmind.db  # Not logging, but db file

# Check Node process
ps aux | grep node

# Test API connectivity
curl http://localhost:5001/health

# View database (requires SQLite3)
sqlite3 backend/groupmind.db "SELECT COUNT(*) FROM users;"

# Check rate limiting
curl -i http://localhost:5001/api/auth/me  # Should show rate limit headers
```

---

## User Roles & Tiers

**Roles:**
- user (default)
- premium (paid users)
- moderator (can moderate)
- admin (full access)

**Tiers:**
- free (default)
- premium (paid subscription)

---

## Next Steps

1. ✅ **Phase 3 (Security)** - Complete
2. ✅ **Phase 5 (Backend)** - Complete
3. ⏳ **AI Scoring** - Integrate Grok/OpenAI API
4. ⏳ **Payments** - Add Stripe integration
5. ⏳ **Deployment** - Docker + Cloud hosting

---

## Support Resources

- 📖 Full setup guide: `SETUP.md`
- 📚 API reference: `API.md`
- 📋 Implementation details: `IMPLEMENTATION_SUMMARY.md`
- 🐛 Error messages in terminal
- 🆘 Check `.env` file for configuration

---

## Tips & Tricks

```bash
# Use npm-check-updates to update dependencies
npx npm-check-updates -u

# Format code
npm run lint

# Generate API docs
npm run docs  # (if configured)

# Debug environment
node -e "console.log(process.env)"

# Test database connection
npm run test:db  # (if configured)
```

---

**Status**: ✅ Production Ready  
**Last Updated**: May 26, 2024  
**Maintainer**: Nehanshu
