param(
    [string]$Iscc = "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not (Test-Path $Iscc)) {
    throw "ISCC.exe nao encontrado em '$Iscc'. Informe o caminho com -Iscc."
}

$cargoBin = Join-Path $env:USERPROFILE ".cargo\bin"
if (Test-Path $cargoBin) {
    $env:Path = "$cargoBin;$env:Path"
}

Write-Host "==> Gerando frontend (npm run build)"
npm run build
if ($LASTEXITCODE -ne 0) { throw "npm run build falhou" }

Write-Host "==> Compilando executavel Tauri (release, sem bundle)"
npx tauri build --no-bundle
if ($LASTEXITCODE -ne 0) { throw "tauri build falhou" }

$exe = Join-Path $root "src-tauri\target\release\jps-earth-3d.exe"
if (-not (Test-Path $exe)) { throw "Executavel nao encontrado: $exe" }

$pkg = Get-Content (Join-Path $root "package.json") -Raw | ConvertFrom-Json
$version = $pkg.version

$issPath = Join-Path $root "installer\jps-earth-3d.iss"
if ((Get-Content $issPath -Raw) -notmatch ('#define MyAppVersion "' + [regex]::Escape($version) + '"')) {
    throw "Versao do instalador (jps-earth-3d.iss) diverge de package.json ($version)"
}

Write-Host "==> Compilando instalador Inno Setup (versao $version)"
& $Iscc $issPath
if ($LASTEXITCODE -ne 0) { throw "ISCC falhou" }

$output = Join-Path $root "dist-installer\JPS-Earth-3D-Setup-$version.exe"
if (-not (Test-Path $output)) { throw "Instalador nao encontrado: $output" }
Write-Host "Instalador gerado em: $output"
