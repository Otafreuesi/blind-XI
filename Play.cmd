@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Node.js 22 or newer is needed for the Wi-Fi server. You can open BlindXI.html directly for one-screen play.
 pause
 exit /b 1
)
echo Keep this window open during your auction. Press Ctrl+C to stop the server.
start "" "http://127.0.0.1:8347/"
node host.mjs
if errorlevel 1 pause
