@echo off
setlocal enabledelayedexpansion

:: Encoding for emojis
chcp 65001 >nu

:: Resolve absolute paths based on this script location
set "ROOT=%~dp0"
set "BACKEND_DIR=%ROOT%backend"
set "FRONTEND_DIR=%ROOT%frontend"

:: Parse command line arguments
set BUILD_BACKEND=false
set BUILD_FRONTEND=false

if "%1"=="--build-backend" set BUILD_BACKEND=true
if "%1"=="--build-frontend" set BUILD_FRONTEND=true
if "%1"=="--build-all" (
    set BUILD_BACKEND=true
    set BUILD_FRONTEND=true
)

echo ========================================
echo    FGO Analytics - Build & Run Script
echo ========================================
echo.
echo Arguments detected:
echo   Build Backend: %BUILD_BACKEND%
echo   Build Frontend: %BUILD_FRONTEND%
echo.

:: If neither build flag provided, just start (no build)
if "%BUILD_BACKEND%"=="false" if "%BUILD_FRONTEND%"=="false" (
    echo [1/3] Starting Backend Server...
    start "FGO Analytics Backend" cmd /k "cd /d %BACKEND_DIR% && npm run start"
    echo ✅ Backend server started in new window
    
    echo.
    echo [2/3] Starting Frontend Development Server...
    start "FGO Analytics Frontend" cmd /k "cd /d %FRONTEND_DIR% && npm run start"
    echo ✅ Frontend dev server started in new window
    
    echo.
    echo [3/3] Opening application in browser...
    timeout /t 5 /nobreak >nul
    start http://localhost:5173
    echo ✅ Browser opened to http://localhost:5173
    
    goto :success
)

echo [1/8] Checking current directory...
echo Current directory: %cd%
echo Script root: %ROOT%
echo Backend dir: %BACKEND_DIR%
echo Frontend dir: %FRONTEND_DIR%
echo.

echo [2/8] Checking if Node.js is installed...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js is not installed or not in PATH!
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)
echo ✅ Node.js found: 
node --version

echo.
echo [3/8] Checking if backend directory exists...
if not exist "%BACKEND_DIR%" (
    echo ❌ Backend directory not found!
    echo Expected: %BACKEND_DIR%
    pause
    exit /b 1
)
echo ✅ Backend directory found

if "%BUILD_BACKEND%"=="true" (
    echo.
    echo [4a/8] Checking backend dependencies...
    pushd "%BACKEND_DIR%"
    if not exist "node_modules" (
        echo ❌ Backend node_modules not found! Installing dependencies...
        call npm install
        if %errorlevel% neq 0 (
            echo ❌ Backend npm install failed!
            popd
            pause
            exit /b 1
        )
    )
    echo ✅ Backend dependencies ready

    echo.
    echo [4b/8] Building Backend...
    call npm run build
    if %errorlevel% neq 0 (
        echo ❌ Backend build failed!
        echo Check the error messages above
        popd
        pause
        exit /b 1
    )
    echo ✅ Backend built successfully!
    
    echo.
    echo [4c/8] Starting Backend Server...
    start "FGO Analytics Backend" cmd /k "cd /d %BACKEND_DIR% && npm run start"
    echo ✅ Backend server started in new window
    popd
) else (
    echo.
    echo [4/8] Skipping backend build - starting server directly...
    start "FGO Analytics Backend" cmd /k "cd /d %BACKEND_DIR% && npm run start"
    echo ✅ Backend server started in new window
)

echo.
echo [5/8] Checking if frontend directory exists...
if not exist "%FRONTEND_DIR%" (
    echo ❌ Frontend directory not found!
    echo Expected: %FRONTEND_DIR%
    pause
    exit /b 1
)
echo ✅ Frontend directory found

if "%BUILD_FRONTEND%"=="true" (
    echo.
    echo [6a/8] Checking frontend dependencies...
    pushd "%FRONTEND_DIR%"
    if not exist "node_modules" (
        echo ❌ Frontend node_modules not found! Installing dependencies...
        call npm install
        if %errorlevel% neq 0 (
            echo ❌ Frontend npm install failed!
            popd
            pause
            exit /b 1
        )
    )
    echo ✅ Frontend dependencies ready

    echo.
    echo [6b/8] Building Frontend...
    call npm run build
    if %errorlevel% neq 0 (
        echo ❌ Frontend build failed!
        echo Check the error messages above
        popd
        pause
        exit /b 1
    )
    echo ✅ Frontend built successfully!

    echo.
    echo [6c/8] Starting Frontend Development Server...
    start "FGO Analytics Frontend" cmd /k "cd /d %FRONTEND_DIR% && npm run start"
    echo ✅ Frontend dev server started in new window
    popd
) else (
    echo.
    echo [6/8] Skipping frontend build - starting dev server directly...
    start "FGO Analytics Frontend" cmd /k "cd /d %FRONTEND_DIR% && npm run start"
    echo ✅ Frontend dev server started in new window
)

echo.
echo [7/8] Waiting for services to start...
timeout /t 8 /nobreak >nul

echo.
echo [8/8] Opening application in browser...
start http://localhost:5173
echo ✅ Browser opened to http://localhost:5173

:success
echo.
echo ========================================
echo    🎉 All services are now running!
echo ========================================
echo.
echo 📱 Frontend: http://localhost:5173
echo 🔧 Backend API: http://localhost:3000
echo.
echo 💡 Keep these terminal windows open to see logs
echo 💡 Press Ctrl+C in any window to stop that service
echo.
echo 🚀 FGO Analytics app is ready!
echo.
