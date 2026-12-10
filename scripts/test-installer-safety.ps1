param([string]$AssemblyPath = 'release\KuroLauncher-Setup-0.6.0-x64.exe')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression
$project = Split-Path $PSScriptRoot -Parent
$assembly = [Reflection.Assembly]::LoadFile((Join-Path $project $AssemblyPath))
$flags = [Reflection.BindingFlags]'Instance,NonPublic'
$fixture = Join-Path ([IO.Path]::GetTempPath()) ('kuro-installer-060-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path (Join-Path $fixture 'worlds\KeepWorld') -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $fixture 'keep.txt'), 'Unrelated user file')
[IO.File]::WriteAllText((Join-Path $fixture 'worlds\KeepWorld\level.dat'), 'World fixture')
[IO.File]::WriteAllText((Join-Path $fixture 'KuroLauncher.exe'), 'Previous binary fixture')
$installerType = $assembly.GetType('KuroSetup.InstallerForm')
$installer = [Activator]::CreateInstance($installerType)
try {
  $installerType.GetField('installPath',$flags).SetValue($installer,$fixture)
  $installerType.GetMethod('ExtractPayload',$flags).Invoke($installer,@())
  $installerType.GetMethod('WriteUninstaller',$flags).Invoke($installer,@())
} finally { $installer.Dispose() }
function FileHash([string]$file) {
  $algorithm = [Security.Cryptography.SHA256]::Create()
  $stream = [IO.File]::OpenRead($file)
  try { [BitConverter]::ToString($algorithm.ComputeHash($stream)) } finally { $stream.Dispose(); $algorithm.Dispose() }
}
if ((FileHash (Join-Path $fixture 'KuroLauncher.exe')) -ne (FileHash (Join-Path $project 'src-tauri\target\release\KuroLauncher.exe'))) { throw 'Installer native payload mismatch' }
if ([IO.File]::ReadAllText((Join-Path $fixture 'KuroLauncher.exe.previous')) -ne 'Previous binary fixture') { throw 'Previous launcher was not backed up' }
$installer = [Activator]::CreateInstance($installerType)
try {
  $installerType.GetField('installPath',$flags).SetValue($installer,$fixture)
  $installerType.GetMethod('ExtractPayload',$flags).Invoke($installer,@())
} finally { $installer.Dispose() }
if ((FileHash (Join-Path $fixture 'KuroLauncher.exe.previous')) -ne (FileHash (Join-Path $fixture 'KuroLauncher.exe'))) { throw 'Repeated update did not replace the old backup safely' }
$payloadStream = $assembly.GetManifestResourceStream('payload.zip')
$archive = [IO.Compression.ZipArchive]::new($payloadStream,[IO.Compression.ZipArchiveMode]::Read)
try {
  $names = @($archive.Entries | ForEach-Object FullName)
  if ($names.Count -ne 2 -or $names -notcontains 'KuroLauncher.exe' -or $names -notcontains 'MicrosoftEdgeWebview2Setup.exe') { throw 'Unexpected native payload contents' }
} finally { $archive.Dispose(); $payloadStream.Dispose() }
$uninstallerAssembly = [Reflection.Assembly]::LoadFile((Join-Path $fixture 'Uninstall KuroLauncher.exe'))
$uninstallerType = $uninstallerAssembly.GetType('KuroSetup.UninstallerForm')
$uninstaller = [Activator]::CreateInstance($uninstallerType)
try {
  $uninstallerType.GetField('installPath',$flags).SetValue($uninstaller,$fixture)
  # This invokes only file cleanup in our fixture, not registry or settings cleanup.
  # ScheduleSelfDelete checks the current process and cannot schedule PowerShell.
  $uninstallerType.GetMethod('RemoveInstalledFiles',$flags).Invoke($uninstaller,@())
} finally { $uninstaller.Dispose() }
foreach ($name in @('keep.txt','worlds\KeepWorld\level.dat')) {
  if (-not (Test-Path -LiteralPath (Join-Path $fixture $name))) { throw "Unrelated file was deleted: $name" }
}
if (Test-Path -LiteralPath (Join-Path $fixture 'KuroLauncher.exe')) { throw 'Owned launcher file was not removed' }
Write-Output "PASS: actual payload, repeated atomic replacement/backup, native executable hash, unrelated files/world preservation. Fixture: $fixture"
