param([string]$AssemblyPath = 'release\KuroLauncher-Setup-0.6.0-x64.exe')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$project = Split-Path $PSScriptRoot -Parent
$assembly = [Reflection.Assembly]::LoadFile((Join-Path $project $AssemblyPath))
$type = $assembly.GetType('KuroSetup.InstallerForm')
$flags = [Reflection.BindingFlags]'Instance,NonPublic'
$outputDirectory = Join-Path $project 'build\custom-installer\preview-0.6.0'
New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null
foreach ($language in @('ru','en')) {
  $form = [Activator]::CreateInstance($type)
  try {
    $type.GetField('language',$flags).SetValue($form,$language)
    $form.CreateControl()
    foreach ($page in 0..5) {
      $type.GetField('page',$flags).SetValue($form,$page)
      $type.GetField('installProgress',$flags).SetValue($form,58)
      $type.GetField('installStatus',$flags).SetValue($form, ($type.GetMethod('T',$flags).Invoke($form,@('extracting')) + '58%'))
      $bitmap = New-Object Drawing.Bitmap $form.Width,$form.Height
      try {
        $form.DrawToBitmap($bitmap,(New-Object Drawing.Rectangle 0,0,$form.Width,$form.Height))
        $bitmap.Save((Join-Path $outputDirectory "$language-$page.png"),[Drawing.Imaging.ImageFormat]::Png)
      } finally { $bitmap.Dispose() }
      $next = $type.GetMethod('RectNext',$flags).Invoke($form,@())
      if ($next.Bottom -gt $form.ClientSize.Height -or $next.Right -gt $form.ClientSize.Width) { throw 'Footer action outside the window' }
    }
    $type.GetField('page',$flags).SetValue($form,3)
    foreach ($method in @('RectTheme','RectLanguage','RectRam','RectJava')) {
      $rect=$type.GetMethod($method,$flags).Invoke($form,@())
      if ($rect.Height -ne 44 -or $rect.Right -ne 920) { throw "Misaligned settings control: $method" }
      $point=New-Object Drawing.Point ($rect.X + 8),($rect.Y + 8)
      if (-not $type.GetMethod('HitTest',$flags).Invoke($form,@($point)).StartsWith('select')) { throw "Settings hitbox mismatch: $method" }
    }
    $type.GetField('page',$flags).SetValue($form,2)
    $componentPoint = New-Object Drawing.Point 310,268
    if ($type.GetMethod('HitTest',$flags).Invoke($form,@($componentPoint)) -ne 'component1') { throw 'Components hitboxes do not match drawn rows' }
    $type.GetField('page',$flags).SetValue($form,5)
    $finishPoint = New-Object Drawing.Point 310,310
    if ($type.GetMethod('HitTest',$flags).Invoke($form,@($finishPoint)) -ne 'run') { throw 'Finish checkbox hitbox mismatch' }
    $type.GetField('page',$flags).SetValue($form,0)
    $message = New-Object Windows.Forms.Message
    $type.GetMethod('ProcessCmdKey',$flags).Invoke($form,@($message,[Windows.Forms.Keys]::Tab)) | Out-Null
    if ($type.GetField('keyboardFocus',$flags).GetValue($form) -ne 'next') { throw 'Keyboard focus did not reach Next' }
    $type.GetMethod('ProcessCmdKey',$flags).Invoke($form,@($message,[Windows.Forms.Keys]::Enter)) | Out-Null
    if ($type.GetField('page',$flags).GetValue($form) -ne 1) { throw 'Enter did not advance the page' }
    $type.GetMethod('FocusPathField',$flags).Invoke($form,@())
    $selectAll = New-Object Windows.Forms.KeyEventArgs ([Windows.Forms.Keys]::Control -bor [Windows.Forms.Keys]::A)
    $type.GetMethod('OnKeyDown',$flags).Invoke($form,@($selectAll.PSObject.BaseObject))
    $type.GetMethod('InsertPathText',$flags).Invoke($form,@('C:\Kuro Test\Launcher'))
    if ($type.GetField('installPath',$flags).GetValue($form) -ne 'C:\Kuro Test\Launcher') { throw 'Ctrl+A replacement failed' }
    $type.GetMethod('OpenDropdown',$flags).Invoke($form,@('lang'))
    $type.GetMethod('ProcessCmdKey',$flags).Invoke($form,@($message,[Windows.Forms.Keys]::Down)) | Out-Null
    $type.GetMethod('ProcessCmdKey',$flags).Invoke($form,@($message,[Windows.Forms.Keys]::Enter)) | Out-Null
    if ($type.GetField('language',$flags).GetValue($form) -eq $language) { throw 'Dropdown keyboard selection did not change language' }
    $javaPath = 'C:\Program Files\Java\bin\java.exe'
    $type.GetField('javaMode',$flags).SetValue($form,1)
    $type.GetField('customJavaPath',$flags).SetValue($form,$javaPath)
    $settings = $type.GetMethod('BuildSettingsJson',$flags).Invoke($form,@()) | ConvertFrom-Json
    if ($settings.javaPath -ne $javaPath) { throw 'Selected Java path was not serialized correctly' }
  } finally { $form.Dispose() }
}
Write-Output "PASS: six pages RU/EN, aligned hitboxes, Tab/Enter navigation, dropdown arrows, and Ctrl+A path replacement. Preview: $outputDirectory"
