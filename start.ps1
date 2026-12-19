$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $Root "backend"
$PythonExe = Join-Path $BackendDir ".venv\Scripts\python.exe"

if (-not (Test-Path $PythonExe)) {
    Write-Error "Backend virtual environment not found at $PythonExe"
}

function Test-Port($Port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        $wait = $iar.AsyncWaitHandle.WaitOne(500, $false)
        if ($wait -and $client.Connected) {
            $client.EndConnect($iar)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

if (-not (Test-Port 27017)) {
    $MongodExe = Join-Path $env:LOCALAPPDATA "Programs\mongodb\bin\mongod.exe"
    $MongoData = Join-Path $env:LOCALAPPDATA "Programs\mongodb\data"
    $MongoLog = Join-Path $env:LOCALAPPDATA "Programs\mongodb\mongod.log"
    if (-not (Test-Path $MongodExe)) {
        $cmd = Get-Command mongod -ErrorAction SilentlyContinue
        if ($cmd) { $MongodExe = $cmd.Source }
    }
    if (-not (Test-Path $MongodExe)) {
        Write-Error "mongod.exe not found. Please install or start MongoDB on port 27017."
    }
    if (-not (Test-Path $MongoData)) {
        New-Item -ItemType Directory -Path $MongoData -Force | Out-Null
    }
    Write-Host "Starting MongoDB on 127.0.0.1:27017..." -ForegroundColor Cyan
    Start-Process -FilePath $MongodExe -ArgumentList "--dbpath", "`"$MongoData`"", "--port", "27017", "--bind_ip", "127.0.0.1", "--logpath", "`"$MongoLog`"" -WindowStyle Hidden
    for ($i = 0; $i -lt 20; $i++) {
        if (Test-Port 27017) { break }
        Start-Sleep -Milliseconds 500
    }
    if (-not (Test-Port 27017)) {
        Write-Error "MongoDB failed to start on port 27017."
    }
}

Write-Host "Starting Math Empire at http://localhost:8000 ..." -ForegroundColor Green
Set-Location $BackendDir
& $PythonExe -m uvicorn server:app --host 127.0.0.1 --port 8000
