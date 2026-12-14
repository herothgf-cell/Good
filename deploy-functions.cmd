@echo off
rem Double-click to deploy the Good Supabase Edge Functions from origin/dev.
rem Pass "main" as the first argument to deploy origin/main instead.
cd /d "%~dp0"
set BRANCH=%1
if "%BRANCH%"=="" set BRANCH=dev
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\deploy-functions.ps1" -Branch %BRANCH%
set CODE=%ERRORLEVEL%
echo.
pause
exit /b %CODE%
