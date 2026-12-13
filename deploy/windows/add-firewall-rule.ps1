<#
.SYNOPSIS
  Lets phones and other PCs on the office network open ZakiPay (Windows Firewall rule).

.DESCRIPTION
  NEEDS ADMINISTRATOR RIGHTS: right-click PowerShell > "Run as administrator".

  What it does:
    1. Reads the app port from server\.env (PORT=..., default 4000), or uses -Port.
    2. Removes an older ZakiPay rule with the same name, if there is one.
    3. Adds ONE inbound rule "ZakiPay App (TCP <port>)" that allows TCP on that port
       for the PRIVATE network profile only. On Public networks (cafes, hotels) the port stays closed.
    4. Shows which profile each network connection has. The office Wi-Fi/Ethernet must be
       "Private", or phones will not connect. It does NOT change the profile for you; the
       command to do that is printed if needed.

  MongoDB (port 27017) is not opened: it must only listen on 127.0.0.1.
  Remove the rule with remove-firewall-rule.ps1.

.PARAMETER Port
  The app port. Default: PORT from server\.env, or 4000.
#>
#Requires -RunAsAdministrator
param([int]$Port)

$ErrorActionPreference = 'Stop'
$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

if (-not $Port) {
  $Port = 4000
  $envFile = Join-Path $ProjectDir 'server\.env'
  if (Test-Path $envFile) {
    $m = Select-String -Path $envFile -Pattern '^\s*PORT\s*=\s*(\d+)' | Select-Object -First 1
    if ($m) { $Port = [int]$m.Matches[0].Groups[1].Value }
  }
}

$name = "ZakiPay App (TCP $Port)"
Get-NetFirewallRule -Group 'ZakiPay' -ErrorAction SilentlyContinue | Remove-NetFirewallRule

New-NetFirewallRule -DisplayName $name -Group 'ZakiPay' -Direction Inbound -Action Allow `
  -Protocol TCP -LocalPort $Port -Profile Private `
  -Description 'ZakiPay receipt app on the office network (Private profile only).' | Out-Null
Write-Host "Firewall rule added: $name, inbound, Private networks only." -ForegroundColor Green

Write-Host ''
Write-Host 'Network connections on this PC:'
$profiles = Get-NetConnectionProfile
$profiles | Format-Table -AutoSize Name, InterfaceAlias, NetworkCategory | Out-String | Write-Host
if ($profiles | Where-Object { $_.NetworkCategory -eq 'Public' }) {
  Write-Warning ("A connection is set to Public, so phones cannot reach the app through it. If it is the office network, " +
    "make it Private: Settings > Network & Internet > (your network) > Private, or run: " +
    "Set-NetConnectionProfile -InterfaceAlias '<name above>' -NetworkCategory Private")
}
