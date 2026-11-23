$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Venv = Join-Path $Root '.venv'
$Python = Join-Path $Venv 'Scripts\python.exe'
$Cloudflared = Join-Path $Root 'cloudflared.exe'

$listeners = Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue
if ($listeners) {
    throw 'Port 8765 is already in use. Stop the existing Recall Lab launcher before starting the external link.'
}

if (-not (Test-Path -LiteralPath $Python)) {
    python -m venv $Venv
}
& $Python -m pip install --disable-pip-version-check -r (Join-Path $Root 'requirements.txt')

if (-not (Test-Path -LiteralPath $Cloudflared)) {
    $architecture = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture
    $binary = if ($architecture -eq [System.Runtime.InteropServices.Architecture]::Arm64) { 'cloudflared-windows-arm64.exe' } else { 'cloudflared-windows-amd64.exe' }
    $downloadUrl = "https://github.com/cloudflare/cloudflared/releases/latest/download/$binary"
    Write-Host 'Downloading Cloudflare Tunnel from the official release...' -ForegroundColor Cyan
    Invoke-WebRequest -Uri $downloadUrl -OutFile $Cloudflared
}

$securePassword = Read-Host 'Set an external-access password (12+ characters)' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
    $accessPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
}
if ([string]::IsNullOrWhiteSpace($accessPassword) -or $accessPassword.Length -lt 12) {
    throw 'Choose a password with at least 12 characters.'
}

$previousPassword = $env:RECALL_LAB_PASSWORD
$env:RECALL_LAB_PASSWORD = $accessPassword
$serverProcess = Start-Process -FilePath $Python -ArgumentList '-m','uvicorn','server:app','--host','127.0.0.1','--port','8765' -WorkingDirectory $Root -WindowStyle Hidden -PassThru
$env:RECALL_LAB_PASSWORD = $previousPassword

try {
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        try {
            $health = Invoke-RestMethod -Uri 'http://127.0.0.1:8765/api/health' -TimeoutSec 1
            if ($health.status -eq 'ok') { $ready = $true; break }
        } catch {}
        Start-Sleep -Milliseconds 200
    }
    if (-not $ready) { throw 'Recall Lab did not start on localhost:8765.' }

    Write-Host ''
    Write-Host 'Creating a temporary public HTTPS link...' -ForegroundColor Cyan
    Write-Host 'Copy the https://<random>.trycloudflare.com URL shown below to your phone.' -ForegroundColor Green
    Write-Host 'Browser sign-in: username = recall; password = the one you just set.' -ForegroundColor Yellow
    Write-Host 'Keep this window open. Ctrl+C closes both the public link and the local server.' -ForegroundColor DarkGray
    & $Cloudflared tunnel --url 'http://127.0.0.1:8765'
} finally {
    if (-not $serverProcess.HasExited) { Stop-Process -Id $serverProcess.Id -Force }
}
