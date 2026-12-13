<#
.SYNOPSIS
  Restores a ZakiPay backup (made by backup.ps1) into a database you name.

.DESCRIPTION
  NEEDS: MongoDB Database Tools (mongorestore.exe), a separate download:
      https://www.mongodb.com/try/download/database-tools
  Check with:  mongorestore --version

  Administrator rights are not needed.

  What it does:
    1. Reads manifest.txt in the backup folder and checks the archive's SHA-256 checksum,
       so a damaged or changed backup is refused.
    2. Restores the archive into -TargetDatabase with mongorestore (collections, documents
       and indexes), renaming the original database name to the target name.
    3. Prints how many documents were restored.

  SAFETY: for a test restore, use a new name such as zakipay_restore_test and compare it
  with "npm run verify:restore --prefix server -- zakipay zakipay_restore_test".
  Restoring over the live database "zakipay" is refused unless you add -AllowLiveDatabase,
  and then you must type the database name to confirm. Stop the ZakiPay app first.

.PARAMETER BackupFolder
  A dated backup folder, for example D:\ZakiPayBackups\zakipay-2026-12-13

.PARAMETER TargetDatabase
  Database to restore into, for example zakipay_restore_test.

.PARAMETER Drop
  Delete each collection in the target database before restoring it (needed when the target
  already has data). Without it, documents that already exist are skipped with an error.

.PARAMETER AllowLiveDatabase
  Allow restoring into the live "zakipay" database (asks you to type its name).

.PARAMETER MongoUri
  Where MongoDB runs. Default: mongodb://127.0.0.1:27017/?directConnection=true

.PARAMETER MongorestorePath
  Full path to mongorestore.exe, if it is not on PATH or in C:\Program Files\MongoDB\Tools.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\deploy\windows\restore.ps1 -BackupFolder D:\ZakiPayBackups\zakipay-2026-12-13 -TargetDatabase zakipay_restore_test
#>
param(
  [Parameter(Mandatory = $true)][string]$BackupFolder,
  [Parameter(Mandatory = $true)][string]$TargetDatabase,
  [switch]$Drop,
  [switch]$AllowLiveDatabase,
  [string]$MongoUri = 'mongodb://127.0.0.1:27017/?directConnection=true',
  [string]$MongorestorePath
)

$ErrorActionPreference = 'Stop'

if ($TargetDatabase -notmatch '^[A-Za-z0-9_-]+$') { throw "Invalid database name: $TargetDatabase" }

$BackupFolder = (Resolve-Path $BackupFolder).Path
$manifestFile = Join-Path $BackupFolder 'manifest.txt'
if (-not (Test-Path $manifestFile)) { throw "No manifest.txt in $BackupFolder. Is this a folder made by backup.ps1?" }
$manifest = Get-Content $manifestFile -Encoding UTF8

function Get-ManifestValue([string]$Key) {
  $line = $manifest | Where-Object { $_ -like "${Key}: *" } | Select-Object -First 1
  if (-not $line) { throw "manifest.txt has no '$Key' line." }
  return $line.Substring($Key.Length + 2).Trim()
}

$SourceDatabase = Get-ManifestValue 'database'
$archive = Join-Path $BackupFolder (Get-ManifestValue 'file')
$expected = Get-ManifestValue 'sha256'

if ($TargetDatabase -eq 'zakipay' -and -not $AllowLiveDatabase) {
  throw ('Refusing to restore into the live database "zakipay". For a test restore use a new name such as ' +
    'zakipay_restore_test. To really replace live data, stop the app and run again with -AllowLiveDatabase.')
}
if ($TargetDatabase -eq 'zakipay') {
  $typed = Read-Host 'This writes into the LIVE database. Type zakipay to continue'
  if ($typed -ne 'zakipay') { throw 'Not confirmed. Nothing was restored.' }
}

$actual = (Get-FileHash -Algorithm SHA256 -Path $archive).Hash
if ($actual -ne $expected) { throw "Checksum mismatch: the backup file is damaged or was changed. Nothing was restored." }
Write-Host "Checksum OK ($($actual.Substring(0, 12))...)."

if ($MongorestorePath) {
  $mongorestore = $MongorestorePath
} else {
  $cmd = Get-Command mongorestore.exe -ErrorAction SilentlyContinue
  if ($cmd) { $mongorestore = $cmd.Source } else {
    $found = Get-ChildItem 'C:\Program Files\MongoDB\Tools\*\bin\' -Filter 'mongorestore.exe' -ErrorAction SilentlyContinue |
      Sort-Object FullName -Descending | Select-Object -First 1
    if (-not $found) { throw 'mongorestore.exe was not found. Install the MongoDB Database Tools: https://www.mongodb.com/try/download/database-tools' }
    $mongorestore = $found.FullName
  }
}

$restoreArgs = @("--uri=$MongoUri", "--archive=$archive", '--gzip',
  "--nsInclude=$SourceDatabase.*", "--nsFrom=$SourceDatabase.*", "--nsTo=$TargetDatabase.*")
if ($Drop) { $restoreArgs += '--drop' }

Write-Host "Restoring $SourceDatabase (backup $(Split-Path $BackupFolder -Leaf)) into database '$TargetDatabase'..."
$ErrorActionPreference = 'Continue'
$output = & $mongorestore @restoreArgs 2>&1 | ForEach-Object { "$_" }
$exit = $LASTEXITCODE
$ErrorActionPreference = 'Stop'

$output | Select-String -Pattern 'restored successfully|failed|error' | ForEach-Object { Write-Host "  $_" }
if ($exit -ne 0) { throw "mongorestore failed (exit code $exit)." }
Write-Host "Restore finished into '$TargetDatabase'." -ForegroundColor Green
Write-Host 'Expected documents per collection (from manifest.txt):'
$manifest | Where-Object { $_ -like '  *' } | ForEach-Object { Write-Host $_ }
