@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0mcp\launch-opencode.ps1"
exit /b %ERRORLEVEL%
