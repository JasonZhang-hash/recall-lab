$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Venv = Join-Path $Root '.venv'
$Python = Join-Path $Venv 'Scripts\python.exe'

if (-not (Test-Path -LiteralPath $Python)) {
    python -m venv $Venv
}

& $Python -m pip install --disable-pip-version-check -r (Join-Path $Root 'requirements.txt')
$Addresses = [System.Net.Dns]::GetHostAddresses([System.Net.Dns]::GetHostName()) |
    Where-Object { $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and -not [System.Net.IPAddress]::IsLoopback($_) }

Write-Host ''
Write-Host 'Recall Lab is available on this computer at http://127.0.0.1:8765' -ForegroundColor Cyan
foreach ($Address in $Addresses) {
    Write-Host "Phone URL (same trusted Wi-Fi): http://$($Address.IPAddressToString):8765" -ForegroundColor Green
}
Write-Host 'Keep this window open. Press Ctrl+C to stop the server.' -ForegroundColor DarkGray
Write-Host 'Use this LAN launcher only on a trusted private network.' -ForegroundColor Yellow
Set-Location -LiteralPath $Root
& $Python -m uvicorn server:app --host 0.0.0.0 --port 8765
