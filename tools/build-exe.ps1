# 根据相对路径自动编译 JMonitor.exe 并刷新 Windows 资源管理器图标缓存
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$src  = Join-Path $PSScriptRoot 'launcher.cs'
$ico  = Join-Path $root 'renderer\icons\jmonitor-prism.ico'
$out  = Join-Path $root 'JMonitor.exe'

$csc = Get-ChildItem "$env:WINDIR\Microsoft.NET\Framework64\v4*" -Recurse -Filter 'csc.exe' -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
if (-not $csc) { throw '未找到 .NET Framework 4.x csc.exe' }

if (Test-Path $out) { Remove-Item $out -Force }
& $csc /nologo /target:winexe /optimize+ /r:System.Windows.Forms.dll "/win32icon:$ico" "/out:$out" $src
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 通知 Windows Shell 刷新该文件的图标缓存
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class ShellRefresh {
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    public static extern void SHChangeNotify(uint wEventId, uint uFlags, string dwItem1, IntPtr dwItem2);
    [DllImport("shell32.dll")]
    public static extern void SHChangeNotify(uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
}
'@
[ShellRefresh]::SHChangeNotify(0x00002000, 0x0005, $out, [IntPtr]::Zero)  # SHCNE_UPDATEITEM
[ShellRefresh]::SHChangeNotify(0x00001000, 0x0005, $root, [IntPtr]::Zero) # SHCNE_UPDATEDIR
[ShellRefresh]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero) # SHCNE_ASSOCCHANGED
Start-Process -FilePath "$env:WINDIR\System32\ie4uinit.exe" -ArgumentList '-show' -WindowStyle Hidden -ErrorAction SilentlyContinue
Write-Output "Built: $out ($( (Get-Item $out).Length ) bytes)"
