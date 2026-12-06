$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$srcDir = Join-Path $repoRoot 'shared'
$targets = @(
  (Join-Path $repoRoot 'miniprogram/shared'),
  (Join-Path $repoRoot 'cloudfunctions/productionService/shared')
)

foreach ($target in $targets) {
  if (-not (Test-Path -LiteralPath $target)) {
    New-Item -ItemType Directory -Path $target -Force | Out-Null
  }
  Get-ChildItem -LiteralPath $srcDir -Filter '*.js' | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $target $_.Name) -Force
  }
  Write-Output "Synced shared modules -> $target"
}
