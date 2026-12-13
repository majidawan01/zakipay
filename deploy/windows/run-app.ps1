<#
.SYNOPSIS
  Runs the ZakiPay server in production mode and keeps it running.

.DESCRIPTION
  This is the script the "ZakiPay App" Scheduled Task starts at Windows startup
  (see register-app-task.ps1). You do not normally run it by hand.

  What it does, in a loop that never ends:
    1. Starts "node server\src\production.js" in the project folder.
    2. Writes everything the server prints into <LogDir>\app.log, with a time stamp
       on every line. When app.log is bigger than -MaxLogMB it is renamed to app.1.log
       (app.1.log becomes app.2.log, and so on); only -KeepLogs old files are kept.
    3. If the server stops (crash, MongoDB not started yet after a reboot, ...), it waits
       a few seconds (longer each time it fails quickly, up to 60 s) and starts it again.

  The server never logs names, phones or tazkira numbers, so the logs hold no customer data.

  No administrator rights are needed to run this script itself, but the Scheduled Task
  that starts it runs as SYSTEM.

.PARAMETER ProjectDir
  The ZakiPay project folder (the one with server\ and client\). Default: two folders up from this script.

.PARAMETER LogDir
  Folder for app.log and its rotated copies. Default: <ProjectDir>\logs

.PARAMETER NodeExe
  Full path to node.exe. Default: the node.exe found on PATH.

.PARAMETER MaxLogMB
  Rotate app.log when it is bigger than this many megabytes. Default: 10.

.PARAMETER KeepLogs
  How many rotated log files to keep (app.1.log ... app.N.log). Default: 5.
#>
param(
  [string]$ProjectDir,
  [string]$LogDir,
  [string]$NodeExe,
  [double]$MaxLogMB = 10,
  [int]$KeepLogs = 5
)

$ErrorActionPreference = 'Stop'

if (-not $ProjectDir) { $ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
if (-not $LogDir) { $LogDir = Join-Path $ProjectDir 'logs' }
if (-not $NodeExe) { $NodeExe = (Get-Command node.exe -ErrorAction Stop).Source }

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$LogFile = Join-Path $LogDir 'app.log'
$MaxBytes = [int64]($MaxLogMB * 1MB)
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Move-LogFiles {
  # app.(N-1).log -> app.N.log ... app.log -> app.1.log; the oldest is deleted.
  $oldest = Join-Path $LogDir ("app.{0}.log" -f $KeepLogs)
  if (Test-Path $oldest) { Remove-Item $oldest -Force }
  for ($i = $KeepLogs - 1; $i -ge 1; $i--) {
    $src = Join-Path $LogDir ("app.{0}.log" -f $i)
    if (Test-Path $src) { Move-Item $src (Join-Path $LogDir ("app.{0}.log" -f ($i + 1))) -Force }
  }
  if (Test-Path $LogFile) { Move-Item $LogFile (Join-Path $LogDir 'app.1.log') -Force }
}

function Write-Log([string]$Message) {
  $line = '{0} {1}{2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message, [Environment]::NewLine
  [System.IO.File]::AppendAllText($LogFile, $line, $Utf8NoBom)
  if ((Get-Item $LogFile).Length -gt $MaxBytes) { Move-LogFiles }
}

$entry = Join-Path $ProjectDir 'server\src\production.js'
$delay = 5

Write-Log "[runner] ZakiPay runner started (node: $NodeExe, project: $ProjectDir)"

while ($true) {
  $startedAt = Get-Date
  try {
    # cmd.exe merges the server's error output into its normal output, so one reader gets both.
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $env:ComSpec
    $psi.Arguments = '/d /c ""{0}" "{1}" 2>&1"' -f $NodeExe, $entry
    $psi.WorkingDirectory = $ProjectDir
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.CreateNoWindow = $true
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8

    $proc = [System.Diagnostics.Process]::Start($psi)
    Write-Log "[runner] server started"
    while ($null -ne ($line = $proc.StandardOutput.ReadLine())) {
      Write-Log $line
    }
    $proc.WaitForExit()
    Write-Log ("[runner] server stopped with exit code {0}" -f $proc.ExitCode)
  } catch {
    Write-Log ("[runner] could not start the server: {0}" -f $_.Exception.Message)
  }

  # Ran for a while: restart quickly. Keeps failing at once: wait longer each time (max 60 s).
  if (((Get-Date) - $startedAt).TotalSeconds -gt 60) { $delay = 5 } else { $delay = [Math]::Min($delay * 2, 60) }
  Write-Log "[runner] restarting in $delay seconds"
  Start-Sleep -Seconds $delay
}
