@echo off
echo ===================================
echo Fantasy Basketball Draft - Local Setup
echo ===================================
echo.

:: Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo Node.js is not installed. Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

echo Node.js is installed
node --version
echo.

:: Check if npm is installed
where npm >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo npm is not installed. Please install npm.
    pause
    exit /b 1
)

echo npm is installed
npm --version
echo.

:: Install dependencies if node_modules doesn't exist
if not exist "node_modules" (
    echo Installing dependencies...
    npm install
    echo.
)

echo Starting WebSocket server...
echo.
echo Server will start on http://localhost:8080
echo Open this URL in your browser to start drafting!
echo.
echo Press Ctrl+C to stop the server
echo ===================================
echo.

:: Start the server
node server.js
