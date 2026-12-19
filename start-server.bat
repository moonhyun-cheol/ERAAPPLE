@echo off
rem era server launcher: double-click to start (keeps running; auto-restarts on crash).
rem Close this window or press Ctrl+C to stop the server.
cd /d "%~dp0"
title era server

rem Load .env (KEY=VALUE lines). Empty values are skipped so they never wipe existing env vars.
if exist ".env" (
  for /f "usebackq eol=# tokens=1,* delims==" %%A in (".env") do (
    if not "%%B"=="" set "%%A=%%B"
  )
)

if "%ERA_SERVER_PORT%"=="" set "ERA_SERVER_PORT=8787"

netstat -ano | findstr /R /C:":%ERA_SERVER_PORT% .*LISTENING" >nul
if not errorlevel 1 (
  echo.
  echo [era] Port %ERA_SERVER_PORT% is already in use - the server is probably already running.
  echo [era] Stop the old one first ^(close its window, or end its node.exe in Task Manager^).
  echo.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [era] node was not found on PATH. Install Node.js 24+ first.
  pause
  exit /b 1
)

echo [era] starting server on port %ERA_SERVER_PORT% ...
echo [era] PC     : http://127.0.0.1:%ERA_SERVER_PORT%/
echo [era] iPhone : https://node.tail3a522b.ts.net/?token=YOUR_TOKEN  ^(Tailscale must be ON^)
echo.
node server\run.mjs
echo.
echo [era] server stopped.
pause
