@echo off
cd /d "%~dp0"
rem Uruchamia Cyber Quest jako aplikację z własnym oknem (nie w przeglądarce).
where py >nul 2>nul && (py -3 app.py %*) || (python app.py %*)
if errorlevel 1 pause
