@echo off
echo Setting up FGO Analytics project...
echo.

echo Installing backend dependencies...
cd backend
call npm install
if %errorlevel% neq 0 (
    echo Error installing backend dependencies
    pause
    exit /b 1
)

echo.
echo Setting up database...
call npm run db:setup
if %errorlevel% neq 0 (
    echo Error setting up database
    pause
    exit /b 1
)

echo.
echo Seeding database with sample data...
call npm run db:seed
if %errorlevel% neq 0 (
    echo Error seeding database
    pause
    exit /b 1
)

echo.
echo Installing frontend dependencies...
cd ../frontend
call npm install
if %errorlevel% neq 0 (
    echo Error installing frontend dependencies
    pause
    exit /b 1
)

echo.
echo Setup completed successfully!
echo.
echo To start the application:
echo 1. Open a terminal in the backend folder and run: npm run dev
echo 2. Open another terminal in the frontend folder and run: npm run dev
echo.
echo The application will be available at:
echo - Frontend: http://localhost:40001
echo - Backend API: http://localhost:40000
echo.
