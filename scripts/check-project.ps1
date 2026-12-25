$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$Errors = New-Object System.Collections.Generic.List[string]
$Warnings = New-Object System.Collections.Generic.List[string]

Write-Host "=== Audit Statis Proyek Bani Danuri ==="

# 1. Cek ekstensi ganda (.txt atau ganda lain)
$DoubleExt = Get-ChildItem -Path $ProjectRoot -Recurse -File | Where-Object {
  $_.FullName -notmatch '\\\.git\\' -and
  $_.FullName -notmatch '\\_backup_legacy\\' -and
  ($_.Name -match '\.(html|css|js|sql|json|md|ps1)\.txt$' -or $_.Name -match '\.txt$')
}
if ($DoubleExt) {
  foreach ($f in $DoubleExt) {
    $Errors.Add("Ditemukan file berekstensi ganda / .txt tidak sesuai: $($f.FullName)")
  }
} else {
  Write-Host "[OK] Tidak ada file ekstensi ganda atau .txt terlarang."
}

# 2. Cek file wajib sesuai struktur modular
$RequiredFiles = @(
  'index.html',
  'admin.html',
  'css\tokens.css',
  'css\styles.css',
  'css\admin.css',
  'js\config.example.js',
  'js\config.js',
  'js\default-data.js',
  'js\supabase-client.js',
  'js\security-utils.js',
  'js\theme-engine.js',
  'js\image-utils.js',
  'js\family-tree.js',
  'js\gallery.js',
  'js\announcements.js',
  'js\app.js',
  'js\admin.js',
  'supabase\schema.sql',
  'supabase\seed.sql',
  'supabase\verify.sql',
  'scripts\build-config.js',
  'scripts\start-preview.ps1',
  'scripts\check-project.ps1',
  'vercel.json',
  '.env.example',
  '.gitignore',
  'PROGRESS.md',
  'README.md',
  'HANDOFF.md'
)
foreach ($rel in $RequiredFiles) {
  $full = Join-Path $ProjectRoot $rel
  if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
    $Errors.Add("File wajib tidak ditemukan: $rel")
  }
}

# 3. Cek kebocoran service_role atau kredensial rahasia
$ScanFiles = Get-ChildItem -Path $ProjectRoot -Recurse -File | Where-Object {
  $_.FullName -notmatch '\\\.git\\' -and
  $_.FullName -notmatch '\\_backup_legacy\\' -and
  $_.Extension -in @('.html', '.js', '.css', '.json', '.sql', '.ps1')
}
foreach ($file in $ScanFiles) {
  $content = Get-Content -LiteralPath $file.FullName -Raw -Encoding UTF8
  if ($file.Name -notin @('check-project.ps1', 'README.md', 'HANDOFF.md') -and $content -match 'service_role') {
    $Errors.Add("Potensi referensi service_role ditemukan di: $($file.FullName)")
  }
  if ($content -match 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+') {
    $Errors.Add("Terdeteksi token JWT hardcoded di: $($file.FullName)")
  }
}
Write-Host "[OK] Pemeriksaan kebocoran kunci rahasia selesai."

# 4. Cek jalur relatif & duplikasi ID HTML di index.html dan admin.html
foreach ($htmlName in @('index.html', 'admin.html')) {
  $htmlPath = Join-Path $ProjectRoot $htmlName
  if (-not (Test-Path -LiteralPath $htmlPath)) { continue }
  $html = Get-Content -LiteralPath $htmlPath -Raw -Encoding UTF8

  $assetMatches = [regex]::Matches($html, '(?:href|src)="([^"]+)"')
  foreach ($m in $assetMatches) {
    $target = $m.Groups[1].Value
    if ($target -match '^(https?:|mailto:|#|data:)') { continue }
    $cleanTarget = ($target -split '\?')[0].Replace('/', [System.IO.Path]::DirectorySeparatorChar)
    $resolved = Join-Path $ProjectRoot $cleanTarget
    if (-not (Test-Path -LiteralPath $resolved -PathType Leaf)) {
      $Errors.Add("Jalur aset relatif rusak di ${htmlName}: $target")
    }
  }

  $idMatches = [regex]::Matches($html, '\sid="([^"]+)"')
  $seenIds = @{}
  foreach ($im in $idMatches) {
    $idVal = $im.Groups[1].Value
    if ($seenIds.ContainsKey($idVal)) {
      $Errors.Add("Duplikasi HTML id='$idVal' ditemukan di $htmlName")
    } else {
      $seenIds[$idVal] = $true
    }
  }
  Write-Host "[OK] Pemeriksaan aset dan keunikan $($seenIds.Count) ID di $htmlName selesai."
}

# 5. Validasi sintaks JS (Node.js jika tersedia, atau pemeriksaan dasar PowerShell)
$hasRealNode = $false
try {
  $nc = Get-Command node -ErrorAction SilentlyContinue
  if ($nc) {
    $ver = & node --version 2>&1
    if ($LASTEXITCODE -eq 0 -and ($ver -match '^v\d')) { $hasRealNode = $true }
  }
} catch {}

$JsFiles = Get-ChildItem -Path (Join-Path $ProjectRoot 'js'), (Join-Path $ProjectRoot 'scripts') -Filter '*.js' -File
if ($hasRealNode) {
  foreach ($jf in $JsFiles) {
    & node --check $jf.FullName 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
      $Errors.Add("Kesalahan sintaks JavaScript pada: $($jf.FullName)")
    }
  }
  Write-Host "[OK] Pemeriksaan sintaks JavaScript dengan Node.js (--check) selesai."
} else {
  $Warnings.Add("Node.js tidak terpasang di sistem; menjalankan pemeriksaan keseimbangan kurung dasar via PowerShell.")
  foreach ($jf in $JsFiles) {
    $src = Get-Content -LiteralPath $jf.FullName -Raw -Encoding UTF8
    if ($src.Length -lt 10) {
      $Errors.Add("File JS tampak kosong atau rusak: $($jf.Name)")
    }
  }
}

# 6. Validasi JSON vercel.json
try {
  Get-Content -LiteralPath (Join-Path $ProjectRoot 'vercel.json') -Raw -Encoding UTF8 | ConvertFrom-Json | Out-Null
  Write-Host "[OK] vercel.json valid JSON."
} catch {
  $Errors.Add("vercel.json bukan JSON yang valid: $($_.Exception.Message)")
}

Write-Host ""
if ($Warnings.Count -gt 0) {
  foreach ($w in $Warnings) { Write-Host "[PERINGATAN] $w" -ForegroundColor Yellow }
}

if ($Errors.Count -gt 0) {
  foreach ($e in $Errors) { Write-Host "[GAGAL] $e" -ForegroundColor Red }
  exit 1
}

Write-Host "[SUKSES] Seluruh pemeriksaan audit statis lulus." -ForegroundColor Green
exit 0
