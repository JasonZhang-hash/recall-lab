$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Venv = Join-Path $Root '.venv'
$Python = Join-Path $Venv 'Scripts\python.exe'

if (-not (Test-Path -LiteralPath $Python)) {
    python -m venv $Venv
}

& $Python -m pip install --disable-pip-version-check -r (Join-Path $Root 'requirements.txt')
Write-Host ''
Write-Host 'Recall Lab is starting at http://127.0.0.1:8765' -ForegroundColor Cyan
Write-Host 'Press Ctrl+C to stop the server.' -ForegroundColor DarkGray
Set-Location -LiteralPath $Root
& $Python -m uvicorn server:app --host 127.0.0.1 --port 8765

