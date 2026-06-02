#!/bin/bash
# GroupMind Development Startup Script
# Run this to start all services for development

set -e

PROJECT_ROOT="/Users/owner/Projects/GroupMind_AI_Daksh/Groupmind_AI"

echo "╔════════════════════════════════════════════════════════╗"
echo "║     GroupMind AI Debate Arena - Dev Startup Script      ║"
echo "╚════════════════════════════════════════════════════════╝"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to run command in new terminal tab (macOS)
run_in_tab() {
    local name=$1
    local cmd=$2
    echo -e "${GREEN}→${NC} Starting: $name"
    open -a Terminal "$PROJECT_ROOT" <<EOF
        cd "$PROJECT_ROOT"
        $cmd
EOF
}

echo ""
echo -e "${BLUE}Checking prerequisites...${NC}"

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js v16+"
    exit 1
fi
echo -e "${GREEN}✓${NC} Node.js $(node --version) found"

# Check npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm not found"
    exit 1
fi
echo -e "${GREEN}✓${NC} npm $(npm --version) found"

echo ""
echo -e "${BLUE}Installing dependencies...${NC}"

# Install frontend dependencies
if [ ! -d "$PROJECT_ROOT/node_modules" ]; then
    echo -e "${GREEN}→${NC} Installing frontend dependencies..."
    cd "$PROJECT_ROOT"
    npm install
else
    echo -e "${GREEN}✓${NC} Frontend dependencies already installed"
fi

# Install backend dependencies
if [ ! -d "$PROJECT_ROOT/backend/node_modules" ]; then
    echo -e "${GREEN}→${NC} Installing backend dependencies..."
    cd "$PROJECT_ROOT/backend"
    npm install
else
    echo -e "${GREEN}✓${NC} Backend dependencies already installed"
fi

# Check backend .env
if [ ! -f "$PROJECT_ROOT/backend/.env" ]; then
    echo -e "${GREEN}→${NC} Creating backend .env file..."
    cp "$PROJECT_ROOT/backend/.env.example" "$PROJECT_ROOT/backend/.env"
    echo -e "${BLUE}ℹ${NC} Please update backend/.env with your configuration"
fi

echo ""
echo -e "${BLUE}Service URLs:${NC}"
echo -e "${GREEN}✓${NC} Frontend: http://localhost:8080"
echo -e "${GREEN}✓${NC} Backend API: http://localhost:5001/api"
echo -e "${GREEN}✓${NC} Socket.io: ws://localhost:5001"
echo -e "${GREEN}✓${NC} FastAPI (optional): http://localhost:8000"

echo ""
echo -e "${BLUE}To manually start services, run in separate terminals:${NC}"
echo ""
echo "Terminal 1 (Backend):"
echo "  cd $PROJECT_ROOT/backend && npm run dev"
echo ""
echo "Terminal 2 (Frontend):"
echo "  cd $PROJECT_ROOT && npm run dev"
echo ""
echo "Terminal 3 (FastAPI - optional):"
echo "  cd $PROJECT_ROOT && python -m uvicorn fastapi_live_transcribe:app --reload --port 8000"
echo ""

# Instructions for opening in tabs (macOS)
if [[ "$OSTYPE" == "darwin"* ]]; then
    echo -e "${BLUE}Opening services in new terminals...${NC}"
    sleep 1
    
    # Backend
    osascript &>/dev/null << EOF
tell application "Terminal"
    do script "cd '$PROJECT_ROOT/backend' && npm run dev"
end tell
EOF
    sleep 2
    
    # Frontend
    osascript &>/dev/null << EOF
tell application "Terminal"
    do script "cd '$PROJECT_ROOT' && npm run dev"
end tell
EOF
    sleep 2
    
    echo -e "${GREEN}✓${NC} Services started!"
    echo ""
    echo "Browser will open shortly at: http://localhost:8080"
    sleep 3
    open http://localhost:8080
fi

echo -e "${GREEN}✓${NC} Setup complete!"
echo ""
echo "Press Ctrl+C in each terminal to stop services"
