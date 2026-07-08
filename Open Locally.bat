@echo off
REM Open the Multiverse Papers site locally on Windows.
REM Serves THIS folder over a local HTTP server (the site uses ES modules,
REM which browsers refuse to load straight from a file) and opens your browser.
REM Keep this window open while you read; close it or press Ctrl+C to stop.
setlocal
cd /d "%~dp0"
set "PORT=8800"

REM --- find Python 3 ---
set "PY="
where py >nul 2>nul && set "PY=py"
if not defined PY ( where python >nul 2>nul && set "PY=python" )
if not defined PY (
  echo Python 3 is required but was not found.
  echo Install it from https://www.python.org/downloads/ then run this again.
  echo.
  pause
  exit /b 1
)

if not exist "index.html" (
  echo Could not find index.html next to this file.
  pause
  exit /b 1
)

echo.
echo    The Multiverse Papers
echo    Address:  http://localhost:%PORT%/
echo.
echo    A browser tab opens once the server is ready.
echo    Keep this window open while you read; close it (or press Ctrl+C) to stop.
echo.

REM open the browser as soon as the port is accepting connections
start "" powershell -NoProfile -WindowStyle Hidden -Command "$p=%PORT%; for($i=0;$i -lt 60;$i++){ try{ $c=New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1',$p); $c.Close(); Start-Process ('http://localhost:{0}/index.html' -f $p); break }catch{ Start-Sleep -Milliseconds 200 } }"

REM run the server in this window (closing it or Ctrl+C stops serving)
%PY% -m http.server %PORT% --bind 127.0.0.1
