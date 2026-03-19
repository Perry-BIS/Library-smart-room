# UMKC SmartRoom Development Start Script
# PowerShell script to start both frontend and backend services

Write-Host "╔════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║   🎓 UMKC SmartRoom Starting...           ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# Check if Node.js is installed
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Node.js is not installed. Please install Node.js from https://nodejs.org/" -ForegroundColor Red
    exit 1
}

# Check if PostgreSQL is running
try {
    $pgtest = psql -U postgres -c "SELECT 1" 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ PostgreSQL is running" -ForegroundColor Green
    } else {
        Write-Host "⚠️  PostgreSQL might not be running. Please start PostgreSQL service." -ForegroundColor Yellow
    }
} catch {
    Write-Host "⚠️  PostgreSQL might not be running. Please start PostgreSQL service." -ForegroundColor Yellow
}

# Check if Redis is running
try {
    $redistest = redis-cli ping 2>&1
    if ($redistest -eq "PONG") {
        Write-Host "✅ Redis is running" -ForegroundColor Green
    }
} catch {
    Write-Host "⚠️  Redis might not be running. Start Redis with: redis-server" -ForegroundColor Yellow
}

Write-Host ""

# Check and install dependencies if needed
if (-not (Test-Path "backend\node_modules")) {
    Write-Host "📦 Installing backend dependencies..." -ForegroundColor Yellow
    Push-Location backend
    npm install
    Pop-Location
    Write-Host "✅ Backend dependencies installed" -ForegroundColor Green
}

if (-not (Test-Path "frontend\node_modules")) {
    Write-Host "📦 Installing frontend dependencies..." -ForegroundColor Yellow
    Push-Location frontend
    npm install
    Pop-Location
    Write-Host "✅ Frontend dependencies installed" -ForegroundColor Green
}

Write-Host ""
Write-Host "Starting services..." -ForegroundColor Yellow
Write-Host ""

# Start backend in new terminal
Write-Host "🚀 Starting Backend API (Port 5000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend; npm run dev"

# Wait 3 seconds
Start-Sleep -Seconds 3

# Start frontend in new terminal
Write-Host "🎨 Starting Frontend App (Port 3000) with strict port binding..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd frontend; npm run dev -- --port 3000 --strictPort"

Write-Host ""
Write-Host "════════════════════════════════════════════" -ForegroundColor Green
Write-Host "✅ UMKC SmartRoom is starting!" -ForegroundColor Green
Write-Host "════════════════════════════════════════════" -ForegroundColor Green
Write-Host ""
Write-Host "📍 Backend API:  http://localhost:5000" -ForegroundColor White
Write-Host "📍 Frontend App: http://localhost:3000" -ForegroundColor White
Write-Host "📍 Health Check: http://localhost:5000/health" -ForegroundColor White
Write-Host ""
Write-Host "Press Ctrl+C in each terminal window to stop the services" -ForegroundColor Gray
Write-Host ""

