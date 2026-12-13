<#
.SYNOPSIS
  Backs up the ZakiPay database with mongodump into a dated folder and keeps the last 14.

.DESCRIPTION
  NEEDS: MongoDB Database Tools (mongodump.exe). They are NOT part of the MongoDB Server
  installer; they are a separate free download:
      https://www.mongodb.com/try/download/database-tools   (choose Windows, msi)
  To check whether they are installed, run in PowerShell:
      mongodump --version
  If that says "not recognized", install the Tools (default folder
  C:\Program Files\MongoDB\Tools\<version>\bin). This script also looks in that folder,
  so it works even if the folder is not on PATH. Or pass -MongodumpPath.

  Administrator rights are not needed to run this script by hand, as long as you can write to
  -BackupRoot. The daily Scheduled Task (register-backup-task.ps1) runs it as SYSTEM.

  What it does:
    1. Runs mongodump for ONE database (default "zakipay") from 127.0.0.1 into
       <BackupRoot>\<database>-YYYY-MM-DD\<database>.archive.gz (one compressed file).
       It first writes into a ".partial" folder, so a failed backup never replaces a good one.
       Running it twice on the same day replaces that day's backup.
    2. Writes manifest.txt next to the archive: date, database, mongodump version, file size,
       SHA-256 checksum and the number of documents in each collection.
    3. Deletes the oldest dated folders so only the newest -Keep (default 14) remain.
    4. Appends one SUCCESS or FAILURE line to <BackupRoot>\backup.log (with the error if it failed)
       and exits with code 0 (success) or 1 (failure), so the Scheduled Task shows the result.

  A backup on the same disk does not protect against a dead disk, theft or fire: also copy the
  newest dated folder to a USB drive and to the client's cloud storage (see docs\INSTALL.md).

.PARAMETER BackupRoot
  Folder that holds the dated backup folders, for example D:\ZakiPayBackups. Created if missing.

.PARAMETER Database
  Database to back up. Default: zakipay.

.PARAMETER Keep
  Number of dated backups to keep. Default: 14.

.PARAMETER MongoUri
  Where MongoDB runs. Default: mongodb://127.0.0.1:27017/?directConnection=true

.PARAMETER MongodumpPath
  Full path to mongodump.exe, if it is not on PATH or in C:\Program Files\MongoDB\Tools.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\deploy\windows\backup.ps1 -BackupRoot D:\ZakiPayBackups
#>
param(
  [Parameter(Mandatory = $true)][string]$BackupRoot,
  [string]$Database = 'zakipay',
  [int]$Keep = 14,
  [string]$MongoUri = 'mongodb://127.0.0.1:27017/?directConnection=true',
  [string]$MongodumpPath
)

$ErrorActionPreference = 'Stop'

if ($Database -notmatch '^[A-Za-z0-9_-]+$') { throw "Invalid database name: $Database" }
if ($Keep -lt 1) { throw '-Keep must be at least 1' }

New-Item -ItemType Directory -Force -Path $BackupRoot | Out-Null
$BackupRoot = (Resolve-Path $BackupRoot).Path
$LogFile = Join-Path $BackupRoot 'backup.log'

function Write-BackupLog([string]$Status, [string]$Message) {
  $line = '{0} {1} {2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Status, $Message
  Add-Content -Path $LogFile -Value $line -Encoding UTF8
  if ($Status -eq 'FAILURE') { Write-Host $line -ForegroundColor Red } else { Write-Host $line -ForegroundColor Green }
}

function Find-MongoTool([string]$Name, [string]$Given) {
  if ($Given) {
    if (Test-Path $Given) { return (Resolve-Path $Given).Path }
    throw "$Name was not found at $Given"
  }
  $cmd = Get-Command "$Name.exe" -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $found = Get-ChildItem 'C:\Program Files\MongoDB\Tools\*\bin\' -Filter "$Name.exe" -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1
  if ($found) { return $found.FullName }
  throw ("$Name.exe was not found. Install the MongoDB Database Tools (a separate download): " +
    'https://www.mongodb.com/try/download/database-tools , then check with "mongodump --version".')
}

$day = Get-Date -Format 'yyyy-MM-dd'
$final = Join-Path $BackupRoot "$Database-$day"
$partial = "$final.partial"

try {
  $mongodump = Find-MongoTool 'mongodump' $MongodumpPath
  $version = ((& $mongodump --version 2>&1) | Select-Object -First 1) -as [string]

  if (Test-Path $partial) { Remove-Item $partial -Recurse -Force }
  New-Item -ItemType Directory -Path $partial | Out-Null
  $archive = Join-Path $partial "$Database.archive.gz"

  # mongodump prints its progress on the error stream; collect it as text without stopping on it.
  $ErrorActionPreference = 'Continue'
  $output = & $mongodump "--uri=$MongoUri" "--db=$Database" "--archive=$archive" '--gzip' 2>&1 | ForEach-Object { "$_" }
  $exit = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'

  if ($exit -ne 0) { throw ("mongodump failed (exit code $exit): " + (($output | Select-Object -Last 5) -join ' | ')) }
  if (-not (Test-Path $archive) -or (Get-Item $archive).Length -eq 0) { throw 'mongodump wrote no data.' }

  # "done dumping zakipay.receipts (3 documents)" -> receipts = 3
  # (newer mongodump versions put backticks or quotes around the name: `zakipay.receipts`)
  $counts = @()
  foreach ($line in $output) {
    if ($line -match 'done dumping [`"'']?([^\s`"''.]+)\.([^\s`"'']+?)[`"'']? \((\d+) documents?\)') {
      $counts += ('  {0}: {1}' -f $Matches[2], $Matches[3])
    }
  }
  if ($counts.Count -eq 0) { throw "mongodump finished but dumped no collections. Does the database '$Database' exist?" }

  $size = (Get-Item $archive).Length
  $hash = (Get-FileHash -Algorithm SHA256 -Path $archive).Hash
  $manifest = @(
    'ZakiPay backup',
    "database: $Database",
    ('created: {0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')),
    "computer: $env:COMPUTERNAME",
    "tool: $version",
    "file: $Database.archive.gz",
    "bytes: $size",
    "sha256: $hash",
    'documents per collection:'
  ) + ($counts | Sort-Object)
  Set-Content -Path (Join-Path $partial 'manifest.txt') -Value $manifest -Encoding UTF8

  # Swap in the new backup only now that it is complete.
  if (Test-Path $final) {
    $old = "$final.old"
    if (Test-Path $old) { Remove-Item $old -Recurse -Force }
    Rename-Item $final (Split-Path $old -Leaf)
    Rename-Item $partial (Split-Path $final -Leaf)
    Remove-Item $old -Recurse -Force
  } else {
    Rename-Item $partial (Split-Path $final -Leaf)
  }

  # Keep only the newest $Keep dated folders (names sort by date).
  $all = Get-ChildItem $BackupRoot -Directory | Where-Object { $_.Name -match ('^' + [regex]::Escape($Database) + '-\d{4}-\d{2}-\d{2}$') } |
    Sort-Object Name -Descending
  $removed = @($all | Select-Object -Skip $Keep)
  foreach ($dir in $removed) { Remove-Item $dir.FullName -Recurse -Force }

  Write-BackupLog 'SUCCESS' ("{0} ({1:N0} bytes, {2} collections, sha256 {3}); kept {4}, removed {5} old" -f `
      $final, $size, $counts.Count, $hash.Substring(0, 12), [Math]::Min($all.Count, $Keep), $removed.Count)
  exit 0
} catch {
  if (Test-Path $partial) { Remove-Item $partial -Recurse -Force -ErrorAction SilentlyContinue }
  Write-BackupLog 'FAILURE' ("{0}: {1}" -f $Database, $_.Exception.Message)
  exit 1
}
