@echo off
setlocal
cd /d "%~dp0"
echo UAV inspection - use the Python environment for detect.py
python dashboard.py %*
if errorlevel 1 pause
