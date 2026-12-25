param(
  [int]$Port = 8000,
  [switch]$Stop,
  [switch]$Foreground
)

$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$PidFile = Join-Path $ProjectRoot '_preview_server.pid'
$LogFile = Join-Path $ProjectRoot '_preview_server.log'

function Stop-PreviewServer {
  if (Test-Path $PidFile) {
    $rawPid = (Get-Content -Path $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ($rawPid -match '^\d+$') {
      $proc = Get-Process -Id ([int]$rawPid) -ErrorAction SilentlyContinue
      if ($proc) {
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
        Write-Host "Server preview (PID $($proc.Id)) telah dihentikan."
      }
    }
    Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
  }
}

if ($Stop) {
  Stop-PreviewServer
  exit 0
}

function Test-PortFree([int]$CandidatePort) {
  $listener = $null
  try {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $CandidatePort)
    $listener.Start()
    $listener.Stop()
    return $true
  } catch {
    return $false
  } finally {
    if ($listener) {
      try { $listener.Stop() } catch {}
    }
  }
}

function Get-AvailablePort([int]$StartPort) {
  for ($p = $StartPort; $p -lt ($StartPort + 25); $p++) {
    if (Test-PortFree $p) {
      return $p
    }
  }
  throw "Tidak ditemukan port kosong mulai dari $StartPort."
}

function Test-RealPython {
  try {
    $cmd = Get-Command python -ErrorAction SilentlyContinue
    if (-not $cmd -or $cmd.Source -match 'WindowsApps') {
      return $false
    }
    $out = & python --version 2>&1
    if ($LASTEXITCODE -eq 0 -and ($out -match 'Python\s+\d')) {
      return $true
    }
  } catch {}
  return $false
}

function Test-RealNode {
  try {
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    $npxCmd = Get-Command npx -ErrorAction SilentlyContinue
    if ($nodeCmd -and $npxCmd) {
      $out = & node --version 2>&1
      if ($LASTEXITCODE -eq 0 -and ($out -match '^v\d')) {
        return $true
      }
    }
  } catch {}
  return $false
}

function Start-TcpFallbackLoop([int]$ListenPort, [string]$RootPath, [string]$ErrorLogPath) {
  $MimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.svg'  = 'image/svg+xml; charset=utf-8'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.webp' = 'image/webp'
    '.ico'  = 'image/x-icon'
  }

  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $ListenPort)
  $listener.Start()
  $fullRoot = [System.IO.Path]::GetFullPath($RootPath)
  "[$(Get-Date -Format o)] Fallback server listening on 127.0.0.1:$ListenPort" | Out-File -FilePath $ErrorLogPath -Encoding UTF8

  try {
    while ($true) {
      $client = $listener.AcceptTcpClient()
      try {
        $stream = $client.GetStream()
        $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
        $requestLine = $reader.ReadLine()
        while ($true) {
          $hdr = $reader.ReadLine()
          if ([string]::IsNullOrEmpty($hdr)) { break }
        }
        if (-not $requestLine) { continue }

        $parts = $requestLine.Split(' ')
        $method = if ($parts.Length -ge 1) { $parts[0] } else { 'GET' }
        $rawPath = if ($parts.Length -ge 2) { $parts[1] } else { '/' }
        $cleanPath = ($rawPath -split '\?')[0]
        $cleanPath = [System.Uri]::UnescapeDataString($cleanPath)

        if ($cleanPath -eq '/' -or $cleanPath -eq '') { $cleanPath = '/index.html' }
        elseif ($cleanPath -eq '/admin') { $cleanPath = '/admin.html' }

        $rel = $cleanPath.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
        $candidate = [System.IO.Path]::GetFullPath((Join-Path $fullRoot $rel))

        $statusLine = 'HTTP/1.1 404 Not Found'
        $contentType = 'text/plain; charset=utf-8'
        [byte[]]$bodyBytes = [System.Text.Encoding]::UTF8.GetBytes('404 Not Found')

        if ($candidate.StartsWith($fullRoot, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $candidate -PathType Leaf)) {
          $ext = [System.IO.Path]::GetExtension($candidate).ToLowerInvariant()
          $contentType = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { 'application/octet-stream' }
          $bodyBytes = [System.IO.File]::ReadAllBytes($candidate)
          $statusLine = 'HTTP/1.1 200 OK'
        }

        $headerText = "$statusLine`r`nContent-Type: $contentType`r`nContent-Length: $($bodyBytes.Length)`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
        $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerText)
        $stream.Write($headerBytes, 0, $headerBytes.Length)
        if ($method -ne 'HEAD') {
          $stream.Write($bodyBytes, 0, $bodyBytes.Length)
        }
        $stream.Flush()
      } catch {
        # Abaikan koneksi yang ditutup lebih awal
      } finally {
        try { $client.Close() } catch {}
      }
    }
  } catch {
    "[$(Get-Date -Format o)] Server error: $($_.Exception.Message)" | Out-File -FilePath $ErrorLogPath -Append -Encoding UTF8
  } finally {
    $listener.Stop()
  }
}

if ($Foreground) {
  if (Test-RealPython) {
    Set-Location $ProjectRoot
    & python -m http.server $Port --bind 127.0.0.1
    exit $LASTEXITCODE
  } elseif (Test-RealNode) {
    Set-Location $ProjectRoot
    & npx --yes serve -l $Port
    exit $LASTEXITCODE
  } else {
    Start-TcpFallbackLoop -ListenPort $Port -RootPath $ProjectRoot -ErrorLogPath $LogFile
    exit 0
  }
}

Stop-PreviewServer | Out-Null
$ActivePort = Get-AvailablePort -StartPort $Port

$RuntimeLabel = ''
if (Test-RealPython) {
  $RuntimeLabel = 'Python http.server'
  $proc = Start-Process -FilePath 'python' -ArgumentList @('-m', 'http.server', "$ActivePort", '--bind', '127.0.0.1') -WorkingDirectory $ProjectRoot -WindowStyle Hidden -PassThru
  $proc.Id | Set-Content -Path $PidFile -Encoding UTF8
} elseif (Test-RealNode) {
  $RuntimeLabel = 'Node.js npx serve'
  $proc = Start-Process -FilePath 'npx' -ArgumentList @('--yes', 'serve', '-l', "$ActivePort") -WorkingDirectory $ProjectRoot -WindowStyle Hidden -PassThru
  $proc.Id | Set-Content -Path $PidFile -Encoding UTF8
} else {
  $RuntimeLabel = 'PowerShell TcpListener (fallback tanpa Python/Node)'
  $scriptPath = $PSCommandPath
  $proc = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', "`"$scriptPath`"", '-Port', "$ActivePort", '-Foreground') -WorkingDirectory $ProjectRoot -WindowStyle Hidden -PassThru
  $proc.Id | Set-Content -Path $PidFile -Encoding UTF8
}

$ready = $false
for ($i = 0; $i -lt 15; $i++) {
  Start-Sleep -Milliseconds 300
  try {
    $resPub = Invoke-WebRequest -Uri "http://127.0.0.1:$ActivePort/" -UseBasicParsing -TimeoutSec 2
    $resAdm = Invoke-WebRequest -Uri "http://127.0.0.1:$ActivePort/admin.html" -UseBasicParsing -TimeoutSec 2
    if ($resPub.StatusCode -eq 200 -and $resAdm.StatusCode -eq 200) {
      $ready = $true
      break
    }
  } catch {}
}

Write-Host "=========================================="
Write-Host "Preview Lokal Bani Danuri Aktif"
Write-Host "Runtime        : $RuntimeLabel"
Write-Host "Halaman Publik : http://localhost:$ActivePort/"
Write-Host "Panel Admin    : http://localhost:$ActivePort/admin.html"
Write-Host "IPv4 Langsung  : http://127.0.0.1:$ActivePort/"
Write-Host "PID Tersimpan  : $(Get-Content $PidFile -ErrorAction SilentlyContinue)"
Write-Host "Status Probe   : $(if ($ready) { 'HTTP 200 OK' } else { 'Menunggu kesiapan port' })"
Write-Host "Hentikan       : .\scripts\start-preview.ps1 -Stop"
Write-Host "=========================================="
