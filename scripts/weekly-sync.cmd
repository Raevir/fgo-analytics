@echo off
rem The sync for Windows Task Scheduler (README.md, "Every week by itself"): what it prints goes to
rem .cache\sync.log, and the task shows its exit code (0: fine).
cd /d "%~dp0.."
if not exist .cache mkdir .cache
>> .cache\sync.log echo.
>> .cache\sync.log echo ==== %date% %time%
call npm run sync >> .cache\sync.log 2>&1
exit /b %errorlevel%
