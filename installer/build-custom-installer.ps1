$ErrorActionPreference = 'Stop'

$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
$artifactName = "KuroLauncher-Setup-$version-x64.exe"
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'

if (-not (Test-Path $csc)) {
  throw "C# compiler not found: $csc"
}

function Invoke-External {
  param(
    [Parameter(Mandatory = $true)]
    [scriptblock]$Command,
    [Parameter(Mandatory = $true)]
    [string]$Name
  )

  $global:LASTEXITCODE = 0
  & $Command
  if ($LASTEXITCODE -ne 0) {
    throw "$Name failed with exit code $LASTEXITCODE"
  }
}

Push-Location $root
try {
  Invoke-External { npm run build:native } 'Tauri Rust build'

  $customDir = Join-Path $root 'build\custom-installer'
  New-Item -ItemType Directory -Force -Path $customDir | Out-Null
  $nativePayload = Join-Path $customDir 'native-payload'
  New-Item -ItemType Directory -Force -Path $nativePayload | Out-Null
  Copy-Item -LiteralPath (Join-Path $root 'src-tauri\target\release\KuroLauncher.exe') -Destination (Join-Path $nativePayload 'KuroLauncher.exe') -Force
  $webviewBootstrapper = Join-Path $nativePayload 'MicrosoftEdgeWebview2Setup.exe'
  if (-not (Test-Path -LiteralPath $webviewBootstrapper)) {
    Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $webviewBootstrapper -UseBasicParsing
  }
  # PowerShell 7 may pass its module search path to Windows PowerShell 5.
  # Load the matching built-in module rather than an incompatible PS7 copy.
  Import-Module (Join-Path $PSHOME 'Modules\Microsoft.PowerShell.Security\Microsoft.PowerShell.Security.psd1') -Force
  $signature = Get-AuthenticodeSignature -LiteralPath $webviewBootstrapper
  if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Microsoft Corporation') {
    throw 'WebView2 bootstrapper does not have a valid Microsoft signature'
  }

  $payload = Join-Path $customDir 'payload.zip'
  $payloadCompilerPath = 'build\custom-installer\payload.zip'
  Remove-Item -LiteralPath $payload -Force -ErrorAction SilentlyContinue
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::CreateFromDirectory(
    $nativePayload,
    $payload,
    [System.IO.Compression.CompressionLevel]::Optimal,
    $false
  )

  $uninstaller = Join-Path $customDir 'KuroLauncherUninstaller.exe'
  $uninstallerCompilerPath = 'build\custom-installer\KuroLauncherUninstaller.exe'
  Invoke-External { & $csc `
    /nologo `
    /target:winexe `
    /platform:x64 `
    /optimize+ `
    /win32icon:logo\KuroLauncher.ico `
    /win32manifest:installer\KuroSetup.exe.manifest `
    /out:$uninstaller `
    /resource:logo\KuroLauncher.png,logo.png `
    /reference:System.Windows.Forms.dll `
    /reference:System.Drawing.dll `
    /reference:Microsoft.CSharp.dll `
    installer\KuroSetupAssemblyInfo.cs `
    installer\KuroSetupShared.cs `
    installer\KuroUninstaller.cs } 'compile uninstaller'

  $releaseDirectory = Join-Path $root 'release'
  New-Item -ItemType Directory -Force -Path $releaseDirectory | Out-Null
  $installer = Join-Path $releaseDirectory $artifactName
  Invoke-External { & $csc `
    /nologo `
    /target:winexe `
    /platform:x64 `
    /optimize+ `
    /win32icon:logo\KuroLauncher.ico `
    /win32manifest:installer\KuroSetup.exe.manifest `
    /out:$installer `
    /resource:logo\KuroLauncher.png,logo.png `
    /resource:$payloadCompilerPath,payload.zip `
    /resource:$uninstallerCompilerPath,uninstaller.exe `
    /reference:System.Windows.Forms.dll `
    /reference:System.Drawing.dll `
    /reference:Microsoft.CSharp.dll `
    /reference:System.IO.Compression.dll `
    /reference:System.IO.Compression.FileSystem.dll `
    installer\KuroSetupAssemblyInfo.cs `
    installer\KuroSetupShared.cs `
    installer\KuroInstaller.cs } 'compile installer'

  $exe = Get-Item $installer
  $sha512 = [System.Security.Cryptography.SHA512]::Create()
  $stream = [System.IO.File]::OpenRead($exe.FullName)
  try {
    $hashBytes = $sha512.ComputeHash($stream)
  }
  finally {
    $stream.Dispose()
    $sha512.Dispose()
  }
  $sha = [Convert]::ToBase64String($hashBytes)
  $date = [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
  $latest = @(
    ('version: {0}' -f $version)
    'files:'
    ('  - url: {0}' -f $artifactName)
    ('    sha512: {0}' -f $sha)
    ('    size: {0}' -f $exe.Length)
    ('path: {0}' -f $artifactName)
    ('sha512: {0}' -f $sha)
    ("releaseDate: '{0}'" -f $date)
  )
  Set-Content -Path (Join-Path $root 'release\latest.yml') -Value $latest -Encoding UTF8

  Write-Host "Custom installer built: $($exe.FullName)"
  Write-Host "Size: $($exe.Length) bytes"
}
finally {
  Pop-Location
}
