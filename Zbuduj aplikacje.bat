@echo off
cd /d "%~dp0"
echo Buduje aplikacje Cyber Quest... to potrwa 1-3 minuty.
echo.
where py >nul 2>nul && (py -3 build_app.py %*) || (python build_app.py %*)
if errorlevel 1 (
  echo.
  echo Cos poszlo nie tak - zrob zrzut tego okna i wyslij.
  pause
  exit /b 1
)
echo.
echo Gotowe! Aplikacja: dist\CyberQuest.exe
explorer dist
pause
