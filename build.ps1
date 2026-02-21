# build.ps1
$ErrorActionPreference = "Stop"
$ProjectRoot = $PSScriptRoot

Clear-Host
Write-Host "========================================"
Write-Host "   Comic Reader - Build"
Write-Host "========================================"

Set-Location $ProjectRoot

# Check Go
Write-Host "`n[1/4] Checking Go..."
if (-not (Get-Command go -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: Go not found. Install from https://go.dev/dl/" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}
Write-Host "OK: $(go version)" -ForegroundColor Green

# Check Node.js
Write-Host "`n[2/4] Checking Node.js..."
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: Node.js not found. Install from https://nodejs.org/" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}
Write-Host "OK: node $(node --version)  npm $(npm --version)" -ForegroundColor Green

# npm install
Write-Host "`n[3/4] Building frontend..."
Set-Location "$ProjectRoot\web"
if (-not (Test-Path "node_modules")) {
    Write-Host "    Running npm install..."
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: npm install failed" -ForegroundColor Red
        Read-Host "Press Enter to exit"
        exit 1
    }
}
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Frontend build failed" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}
Write-Host "OK: web/dist/ ready" -ForegroundColor Green

# go build
Set-Location $ProjectRoot
Write-Host "`n[4/4] Compiling Go..."
go build -ldflags="-s -w" -o comic-reader.exe .
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Go build failed" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}
$size = [math]::Round((Get-Item "comic-reader.exe").Length / 1MB, 1)
Write-Host "OK: comic-reader.exe ($size MB)" -ForegroundColor Green

Write-Host "`n========================================"
Write-Host "   Build successful!" -ForegroundColor Green
Write-Host "========================================"
Write-Host ""
Write-Host "Run: double-click comic-reader.exe"
Write-Host "Then open: http://localhost:8080"
Write-Host ""
Read-Host "Press Enter to exit"
