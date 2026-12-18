@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================
echo   旅遊筆記本 啟動中...
echo   瀏覽器會自動打開 http://localhost:5178/
echo   使用期間請不要關閉這個視窗
echo ==========================================
start "" cmd /c "timeout /t 2 >nul & start http://localhost:5178/"
python -m http.server 5178 --bind 127.0.0.1
if errorlevel 1 py -m http.server 5178 --bind 127.0.0.1
pause
