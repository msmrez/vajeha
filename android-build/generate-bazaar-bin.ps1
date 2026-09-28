param(
  [string]$BundlePath = (Join-Path $PSScriptRoot 'vajeha-1.0.0.aab'),
  [string]$BinPath = (Join-Path $PSScriptRoot 'vajeha-1.0.0.bin'),
  [string]$BundleSignerPath = ''
)

$ErrorActionPreference = 'Stop'

$signingFile = Join-Path $PSScriptRoot 'signing.properties'
if (-not (Test-Path -LiteralPath $signingFile)) {
  throw 'android-build/signing.properties is required for Bazaar bundle signing.'
}

$signing = @{}
foreach ($line in Get-Content -LiteralPath $signingFile) {
  $separator = $line.IndexOf('=')
  if ($separator -gt 0) {
    $signing[$line.Substring(0, $separator).Trim()] = $line.Substring($separator + 1)
  }
}
foreach ($name in @('storeFile', 'storePassword', 'keyAlias', 'keyPassword')) {
  if ([string]::IsNullOrWhiteSpace($signing[$name])) {
    throw "Missing $name in signing.properties."
  }
}
if (-not (Test-Path -LiteralPath $BundlePath)) { throw "AAB not found: $BundlePath" }

$toolVersion = '0.1.13'
$toolUrl = "https://github.com/cafebazaar/bundle-signer/releases/download/v$toolVersion/bundlesigner-$toolVersion.jar"
$tempRoot = Join-Path ([IO.Path]::GetTempPath()) ('vajeha-bundlesigner-' + [guid]::NewGuid().ToString('N'))
$toolPath = Join-Path $tempRoot "bundlesigner-$toolVersion.jar"
$outDir = Join-Path $tempRoot 'out'
New-Item -ItemType Directory -Path $outDir -Force | Out-Null

try {
  if ([string]::IsNullOrWhiteSpace($BundleSignerPath)) {
    Invoke-WebRequest -Uri $toolUrl -OutFile $toolPath
  } else {
    Copy-Item -LiteralPath $BundleSignerPath -Destination $toolPath -Force
  }
  $storePassFile = Join-Path $tempRoot 'store.pass'
  $keyPassFile = Join-Path $tempRoot 'key.pass'
  Set-Content -LiteralPath $storePassFile -Value $signing.storePassword -NoNewline
  Set-Content -LiteralPath $keyPassFile -Value $signing.keyPassword -NoNewline

  & java -jar $toolPath genbin -v --bundle $BundlePath --bin $outDir `
    --v2-signing-enabled true --v3-signing-enabled false --ks $signing.storeFile `
    --ks-key-alias $signing.keyAlias --ks-pass ('file:' + $storePassFile) `
    --key-pass ('file:' + $keyPassFile)
  if ($LASTEXITCODE -ne 0) { throw "Bazaar bundle signer exited with code $LASTEXITCODE." }

  $generatedBin = Get-ChildItem -LiteralPath $outDir -File | Select-Object -First 1
  if (-not $generatedBin) { throw 'Bazaar bundle signer did not produce a BIN file.' }
  Copy-Item -LiteralPath $generatedBin.FullName -Destination $BinPath -Force
  Get-FileHash -Algorithm SHA256 -LiteralPath $BinPath | Select-Object Path, Hash
}
finally {
  if (Test-Path -LiteralPath $tempRoot) { Remove-Item -LiteralPath $tempRoot -Recurse -Force }
}
