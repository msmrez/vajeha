$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$appDir = Join-Path $repoRoot 'app'
$androidDir = Join-Path $appDir 'android'
$apkSource = Join-Path $androidDir 'app\build\outputs\apk\release\app-release.apk'
$aabSource = Join-Path $androidDir 'app\build\outputs\bundle\release\app-release.aab'
$signingFile = Join-Path $PSScriptRoot 'signing.properties'
$sdkCandidates = @($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT)
if ($env:LOCALAPPDATA) { $sdkCandidates += Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$sdkPath = $sdkCandidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
if (-not $sdkPath) { throw 'Android SDK not found. Install Android SDK or set ANDROID_HOME.' }

if (Test-Path -LiteralPath $signingFile) {
  $signing = @{}
  foreach ($line in Get-Content -LiteralPath $signingFile) {
    $separator = $line.IndexOf('=')
    if ($separator -gt 0) {
      $signing[$line.Substring(0, $separator).Trim()] = $line.Substring($separator + 1)
    }
  }
  $env:VAJEHA_KEYSTORE_PATH = $signing['storeFile']
  $env:VAJEHA_KEYSTORE_PASSWORD = $signing['storePassword']
  $env:VAJEHA_KEY_ALIAS = $signing['keyAlias']
  $env:VAJEHA_KEY_PASSWORD = $signing['keyPassword']
}

foreach ($name in @('VAJEHA_KEYSTORE_PATH', 'VAJEHA_KEYSTORE_PASSWORD', 'VAJEHA_KEY_ALIAS', 'VAJEHA_KEY_PASSWORD')) {
  if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name))) {
    throw "Set $name before creating a signed release build. See android-build/README.md."
  }
}

Push-Location $appDir
try {
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'Web production build failed.' }

  npx cap sync android
  if ($LASTEXITCODE -ne 0) { throw 'Capacitor Android sync failed.' }

  Push-Location $androidDir
  try {
    $gradleTemp = 'C:\Temp'
    if (-not (Test-Path -LiteralPath $gradleTemp)) {
      New-Item -ItemType Directory -Path $gradleTemp | Out-Null
    }
    $previousJavaToolOptions = $env:JAVA_TOOL_OPTIONS
    $previousTemp = $env:TEMP
    $previousTmp = $env:TMP
    $previousAndroidHome = $env:ANDROID_HOME
    $previousAndroidSdkRoot = $env:ANDROID_SDK_ROOT
    $env:JAVA_TOOL_OPTIONS = (($previousJavaToolOptions + ' -Djava.io.tmpdir=' + $gradleTemp).Trim())
    $env:TEMP = $gradleTemp
    $env:TMP = $gradleTemp
    $env:ANDROID_HOME = $sdkPath
    $env:ANDROID_SDK_ROOT = $sdkPath
    try {
      .\gradlew.bat --no-daemon clean assembleRelease bundleRelease
      if ($LASTEXITCODE -ne 0) { throw 'Gradle release build failed.' }
    }
    finally {
      $env:JAVA_TOOL_OPTIONS = $previousJavaToolOptions
      $env:TEMP = $previousTemp
      $env:TMP = $previousTmp
      $env:ANDROID_HOME = $previousAndroidHome
      $env:ANDROID_SDK_ROOT = $previousAndroidSdkRoot
    }
  }
  finally {
    Pop-Location
  }
}
finally {
  Pop-Location
}

if (-not (Test-Path -LiteralPath $apkSource) -or -not (Test-Path -LiteralPath $aabSource)) {
  throw 'Gradle completed but one or more expected release files are missing.'
}

$apkTarget = Join-Path $PSScriptRoot 'vajeha-1.0.1.apk'
$aabTarget = Join-Path $PSScriptRoot 'vajeha-1.0.1.aab'
$binTarget = Join-Path $PSScriptRoot 'vajeha-1.0.1.bin'
Copy-Item -LiteralPath $apkSource -Destination $apkTarget -Force
Copy-Item -LiteralPath $aabSource -Destination $aabTarget -Force
$binArgs = @{ BundlePath = $aabTarget; BinPath = $binTarget }
if (-not [string]::IsNullOrWhiteSpace($env:BAZAAR_BUNDLESIGNER_PATH)) {
  $binArgs.BundleSignerPath = $env:BAZAAR_BUNDLESIGNER_PATH
}
& (Join-Path $PSScriptRoot 'generate-bazaar-bin.ps1') @binArgs
if ($LASTEXITCODE -ne 0) { throw 'Bazaar BIN generation failed.' }
$hashes = Get-FileHash -Algorithm SHA256 -LiteralPath $apkTarget, $aabTarget, $binTarget
$hashFile = Join-Path $PSScriptRoot 'SHA256SUMS.txt'
$hashes | ForEach-Object { "$($_.Hash)  $([IO.Path]::GetFileName($_.Path))" } | Set-Content -LiteralPath $hashFile -Encoding ASCII
Get-Item -LiteralPath $apkTarget, $aabTarget, $binTarget, $hashFile | Select-Object Name, Length, LastWriteTime
$hashes | Select-Object Path, Hash
