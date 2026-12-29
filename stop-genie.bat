@echo off
title Stop GENIE Sandbox Server
cd /d "%~dp0"
echo Stopping any running GENIE / Vite processes on port 3000...
powershell -NoProfile -Command "$conns = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue; foreach ($c in $conns) { $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $c.OwningProcess) -ErrorAction SilentlyContinue; if ($p -and ($p.Name -match 'node' -or $p.CommandLine -match 'vite')) { Write-Host ('Stopping PID ' + $p.ProcessId + ' (' + $p.Name + ')...'); Stop-Process -Id $p.ProcessId -Force } else { Write-Host ('Skipping non-GENIE PID ' + $c.OwningProcess + ' (' + $p.Name + ')') } }"
echo Done.
pause
