# ZakiPay: installing on the office PC (Windows)

This guide is for the developer. It sets up ZakiPay on **one Windows PC in the office** so that it
works **without internet**. Staff use it from that PC and from phones on the office Wi-Fi.

What runs on the PC:

| Part | What it is | Listens on |
| --- | --- | --- |
| MongoDB Community Server | Windows service "MongoDB", single-node replica set `rs0` | `127.0.0.1:27017` only (never the network) |
| ZakiPay app | Node.js, started at boot by the Scheduled Task "ZakiPay App" | `0.0.0.0:4000` (this PC and the office network) |
| Daily backup | Scheduled Task "ZakiPay Daily Backup" (mongodump) | - |

Internet is needed only during installation (downloads and `npm ci`). After that, unplug it.

> The app records receipts. It does not move money, check identities or meet reporting rules by
> itself. The client must confirm their licence and record-keeping duties with Da Afghanistan Bank.

---

## 1. Prepare Windows

1. Windows 10/11 **Pro** (needed for BitLocker, step 15). Install all Windows updates now.
2. **Date, time and time zone**: Settings > Time & language. Set the correct time zone and check the
   clock. Receipt dates and void times depend on it. Check it again after any long power cut.
3. **Power**: Settings > System > Power: "When plugged in, put the device to sleep" = **Never**.
   The app is not reachable while the PC sleeps.
4. **Windows Update active hours**: set them to office hours, so restarts happen at night.
5. Create a Windows **administrator** account for you (the developer) and a **standard** account for
   daily use of the PC. Staff do not need a Windows account to use ZakiPay from phones.

## 2. Node.js LTS

1. Download the **LTS** Windows installer (`.msi`, 64-bit) from https://nodejs.org and install it with
   the default options. You do not need the "tools for native modules" option.
2. Open a new PowerShell and check:

   ```powershell
   node --version
   npm --version
   ```

   Use Node 20 or newer (the LTS line).

## 3. MongoDB Community Server (as a service, replica set `rs0`, local only)

1. Download **MongoDB Community Server** for Windows (`.msi`) from
   https://www.mongodb.com/try/download/community and install it:
   - Setup type **Complete**.
   - **Install MongoD as a Service**: yes, "Run service as Network Service user" (default).
   - MongoDB Compass is optional (not needed).
2. Open **Notepad as administrator** and edit
   `C:\Program Files\MongoDB\Server\<version>\bin\mongod.cfg`. Make sure these parts look exactly like this
   (spaces matter, no tabs):

   ```yaml
   net:
     port: 27017
     bindIp: 127.0.0.1

   replication:
     replSetName: rs0
   ```

   `bindIp: 127.0.0.1` means only programs on this PC can reach the database. Never use `0.0.0.0`
   or `bindIpAll`, and never open port 27017 in the firewall.
3. Restart the service (PowerShell as administrator):

   ```powershell
   Restart-Service MongoDB
   ```

4. The replica set is created in step 6 with `npm run setup:mongo`, so you do **not** need to install
   `mongosh`. (If you prefer mongosh: `rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })`.)

### How to confirm MongoDB only listens on 127.0.0.1

Any of these:

```powershell
Get-NetTCPConnection -LocalPort 27017 -State Listen | Format-Table LocalAddress, LocalPort
```

must show **only** `127.0.0.1` (no `0.0.0.0`, no `::`, no `192.168.x.x`).

```powershell
netstat -ano | findstr :27017
```

must show `127.0.0.1:27017 ... LISTENING` only. And `npm run setup:mongo --prefix server` (step 6)
prints the `bindIp` MongoDB was started with and warns if it is anything else. From a phone or another
PC, `http://<PC-IP>:27017` must not connect.

## 4. MongoDB Database Tools (for backups)

`mongodump` and `mongorestore` are **not** part of the MongoDB Server installer. They are a separate,
free download.

1. Check whether they are already installed:

   ```powershell
   mongodump --version
   ```

   If PowerShell says "not recognized", they are not installed (or not on PATH: look in
   `C:\Program Files\MongoDB\Tools\<version>\bin`).
2. Download **MongoDB Database Tools** for Windows (`.msi`) from
   https://www.mongodb.com/try/download/database-tools and install with the defaults.
3. Open a new PowerShell and run `mongodump --version` again. The backup scripts also look in
   `C:\Program Files\MongoDB\Tools\*\bin` themselves, so they work even if PATH was not updated.

## 5. Copy the project and lock the folder

1. Copy the project to **`C:\ZakiPay`** (the folder that contains `server\`, `client\`, `deploy\`, `docs\`).
   Do **not** copy `node_modules`, `server\.env`, `logs` or `client\dist` from your development PC.
2. Install the libraries (needs internet once):

   ```powershell
   cd C:\ZakiPay
   npm run install:all
   ```

3. **Lock the folder.** The app runs as SYSTEM, so only administrators may change its files
   (otherwise anyone who can edit a script could run programs as SYSTEM). In PowerShell **as administrator**:

   ```powershell
   icacls C:\ZakiPay /inheritance:r /grant:r "Administrators:(OI)(CI)F" "SYSTEM:(OI)(CI)F" "Users:(OI)(CI)RX"
   ```

   The task registration script (step 9) warns if ordinary users can still write to the folder.

## 6. Settings file `server\.env` and MongoDB check

1. Copy the example:

   ```powershell
   Copy-Item C:\ZakiPay\server\.env.example C:\ZakiPay\server\.env
   ```

2. Make a long random secret (this prints 96 random characters):

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

3. Open `server\.env` in Notepad (as administrator) and set:

   ```ini
   PORT=4000
   MONGODB_URI=mongodb://127.0.0.1:27017/zakipay?replicaSet=rs0
   COOKIE_SECURE=false
   JWT_SECRET=<paste the 96 characters from step 2>
   ALLOWED_ORIGINS=
   ```

   - `COOKIE_SECURE=false` is correct for the office: the app is served over plain `http` on the local
     network. (Use `true` only behind https.)
   - Leave `ALLOWED_ORIGINS` **empty** on the office PC. It is only for the development server
     (`http://localhost:5173`). It never accepts `*`.
   - Never share `JWT_SECRET`. Changing it logs everyone out (harmless).
4. Check the settings and MongoDB:

   ```powershell
   cd C:\ZakiPay
   npm run check:config --prefix server
   npm run setup:mongo --prefix server
   ```

   `check:config` must print `OK: production settings are safe`. The app refuses to start in production if
   `JWT_SECRET` is missing, shorter than 32 characters or the example placeholder, if `MONGODB_URI` is
   missing, if `COOKIE_SECURE` is not set to `true`/`false`, or if `ALLOWED_ORIGINS` has a wildcard.
   `setup:mongo` creates the replica set the first time and must end with
   `OK: replica set "rs0" is ready, this node is PRIMARY`.

## 7. Build and a first manual start

```powershell
cd C:\ZakiPay
npm run build:all
npm start
```

`npm start` runs one Node.js process that serves both the app and the API, and prints the addresses,
for example:

```
ZakiPay production server listening on 0.0.0.0:4000
Open the app at:
  http://localhost:4000
  http://192.168.1.20:4000
```

Open `http://localhost:4000` in a browser on the PC: the Pashto login page must appear. Stop it with
**Ctrl+C** (the Scheduled Task will run it from now on).

## 8. First admin user

```powershell
cd C:\ZakiPay
npm run seed:admin --prefix server
```

It asks for a username, a password, a display name and a receipt code prefix (for example `KBL`; receipt
numbers will look like `KBL-000001`). It refuses if an admin already exists.

- Use a **strong password**: at least 12 characters, not used anywhere else. The password is shown on the
  screen while you type, so make sure nobody is watching. Keep a copy in a sealed envelope or a password
  manager owned by the business owner.
- Then log in as the admin and create one **operator** account per staff member on the **Users** page
  (each with its own receipt code). Never share logins: each receipt records who created it.
- When a staff member leaves, **disable** their account (receipts stay).

## 9. Start automatically with Windows

PowerShell **as administrator**:

```powershell
cd C:\ZakiPay
powershell -ExecutionPolicy Bypass -File .\deploy\windows\register-app-task.ps1 -StartNow
```

This checks Node, `server\.env` (production checks), the build and folder permissions, then creates the
Scheduled Task **"ZakiPay App"**: it starts at system startup as SYSTEM (before anyone logs in), restarts the
server if it stops, and writes logs to `C:\ZakiPay\logs\app.log` (rotated at 10 MB, 5 old files kept).
No extra software is installed.

Check it:

```powershell
Get-ScheduledTask -TaskName "ZakiPay App" | Get-ScheduledTaskInfo
Get-Content C:\ZakiPay\logs\app.log -Tail 20
```

To remove it: `.\deploy\windows\unregister-app-task.ps1` (as administrator). This stops the app and
removes the task; data and backups are not touched.

## 10. Firewall (so phones can connect)

PowerShell **as administrator**:

```powershell
cd C:\ZakiPay
powershell -ExecutionPolicy Bypass -File .\deploy\windows\add-firewall-rule.ps1
```

It allows TCP port 4000 (from `server\.env`) **on Private networks only** and lists the network profiles.
The office network connection must be **Private** (Settings > Network & Internet > your network >
Network profile type > Private). Public networks (cafes, hotels) stay closed. Remove the rule with
`remove-firewall-rule.ps1`.

## 11. Fixed local IP address

Phones open the app by the PC's IP address, so it must never change.

- **Best: DHCP reservation in the router.** Find the PC's MAC address:

  ```powershell
  Get-NetAdapter | Format-Table Name, Status, MacAddress
  ```

  In the router's admin page (DHCP / LAN settings), reserve an address such as `192.168.1.20` for that MAC.
  Restart the PC and check with `ipconfig`.
- Or set a static IP in Windows (Settings > Network > your adapter > IP assignment > Manual) using an
  address **outside** the router's DHCP range, with the router as gateway and DNS.
- Wi-Fi: WPA2 or WPA3 with a strong password, router admin password changed from the default. Give
  customers a separate **guest** network, never the office network.

## 12. Phones

1. The phone must be on the **office Wi-Fi**.
2. Open the browser and go to `http://<PC-IP>:4000`, for example `http://192.168.1.20:4000`.
   Type `http://` (not https). The browser may show "Not secure": that is expected for plain http on the
   local network.
3. Add it to the home screen (browser menu > "Add to Home screen") so staff can open it with one tap.
4. Outside the office the app is not reachable. Remote access through a private VPN is a separate step and
   is not part of this installation.

## 13. Daily backup

The Database Tools (step 4) must be installed. Choose a backup folder on a **second disk** if the PC has one
(for example `D:\ZakiPayBackups`), otherwise `C:\ZakiPayBackups`.

PowerShell **as administrator**:

```powershell
cd C:\ZakiPay
powershell -ExecutionPolicy Bypass -File .\deploy\windows\register-backup-task.ps1 -BackupRoot D:\ZakiPayBackups -Time 21:00 -RunNow
```

Each day this creates `D:\ZakiPayBackups\zakipay-YYYY-MM-DD\` with `zakipay.archive.gz` and `manifest.txt`
(checksum and document counts), keeps the newest **14** days, and writes one SUCCESS/FAILURE line per run to
`D:\ZakiPayBackups\backup.log`. If the PC was off at 21:00 the backup runs when it is next switched on.

Check after a minute: `Get-Content D:\ZakiPayBackups\backup.log -Tail 5`

A backup on the same PC does not survive theft, fire or a dead disk, so also:

- **Every week (or every day)**: copy the newest dated folder to a USB drive. Use two USB drives in turn
  and keep one away from the office. Encrypt them with BitLocker To Go (right-click the drive > Turn on BitLocker).
- **When online**: put an **encrypted** copy in the client's cloud storage (for example a password-protected
  7-Zip archive with AES-256). Keep the password off the PC.

You can also run a backup by hand at any time:

```powershell
powershell -ExecutionPolicy Bypass -File C:\ZakiPay\deploy\windows\backup.ps1 -BackupRoot D:\ZakiPayBackups
```

## 14. Test a restore (do this now, then every month)

A backup you have never restored is not a backup. Restore into a **test** database, compare, delete it:

```powershell
cd C:\ZakiPay
powershell -ExecutionPolicy Bypass -File .\deploy\windows\restore.ps1 -BackupFolder D:\ZakiPayBackups\zakipay-2026-12-13 -TargetDatabase zakipay_restore_test
npm run verify:restore --prefix server -- zakipay zakipay_restore_test
```

`restore.ps1` refuses a backup whose checksum does not match, and refuses to write into the live `zakipay`
database unless you add `-AllowLiveDatabase` and type the name to confirm. `verify:restore` only reads; it
compares every collection (document count, a checksum of all documents, indexes) and must end with
`OK: "zakipay_restore_test" is identical to "zakipay"`. Receipts saved after the backup was made will show as
DIFFERENT, so compare right after a backup.

Delete the test database afterwards (mongosh, if installed: `use zakipay_restore_test` then
`db.dropDatabase()`; or Compass). Never drop `zakipay`.

**Real disaster restore** (new PC): do steps 1-7, stop the app (`Stop-ScheduledTask "ZakiPay App"`), then
`restore.ps1 -BackupFolder <newest> -TargetDatabase zakipay -AllowLiveDatabase`, then start the task again.

## 15. Disk encryption and power

- **BitLocker** (Windows Pro): Control Panel > BitLocker Drive Encryption > Turn on, for the system disk and
  the backup disk. Save the **recovery key** away from the PC (printed in the owner's safe, or the owner's
  Microsoft account). Check with `manage-bde -status`. Without the key, a lost password means lost data.
- **UPS**: a line-interactive UPS (about 650-1000 VA) for the PC and the router. Connect its USB cable so
  Windows sees the battery and shuts down cleanly when it runs low (Power Options > battery settings).
  MongoDB survives power cuts thanks to its journal, but a UPS avoids most corruption risk.
- Check the PC's date and time after any long power cut.

## 16. Updating the app later

1. Make a backup by hand (step 13).
2. As administrator: `Stop-ScheduledTask -TaskName "ZakiPay App"` and run `.\deploy\windows\unregister-app-task.ps1`.
3. Copy the new project files over `C:\ZakiPay` (keep `server\.env`, `logs`).
4. `npm run install:all`, `npm run build:all`, `npm run check:config --prefix server`.
5. `.\deploy\windows\register-app-task.ps1 -StartNow`.

## 17. Final offline test checklist

Do this with the client before handing over. Tick every line.

- [ ] Unplug the internet cable from the router (Wi-Fi stays on).
- [ ] Restart the PC. Do **not** log in to Windows.
- [ ] From a phone on the office Wi-Fi, open `http://<PC-IP>:4000` within 2 minutes of the PC starting.
- [ ] Log in as an operator.
- [ ] Create a test receipt with invented data, go through the review step, save it. Note the receipt number.
- [ ] On the PC, log in to Windows, open `http://localhost:4000`, open the same receipt from History.
- [ ] Print it: A5 paper, landscape, one page, stamp circle at the bottom left, numbers correct.
- [ ] Check the per-currency totals in History.
- [ ] As admin, void the test receipt with a reason: it shows the VOIDED mark and leaves the totals.
- [ ] Check `C:\ZakiPay\logs\app.log` shows the start-up lines and no errors.
- [ ] Run a backup by hand and a test restore (step 14); `verify:restore` says identical.
- [ ] From the phone, try `http://<PC-IP>:27017`: it must **not** connect (MongoDB is local only).
- [ ] Plug the internet back in if the office uses it for other things.

## Troubleshooting

| Problem | Check |
| --- | --- |
| Page does not open on the PC | `Get-ScheduledTask "ZakiPay App"` is Running? Last lines of `C:\ZakiPay\logs\app.log`. `Get-Service MongoDB` is Running? |
| Opens on the PC but not on phones | Phone on the office Wi-Fi? Correct IP (`ipconfig`)? Firewall rule present and network profile **Private** (`add-firewall-rule.ps1` lists it)? |
| Log says "ZakiPay will not start. Fix server/.env first." | Fix the listed settings, then `npm run check:config --prefix server`. |
| Log says "MongoDB connection failed" | MongoDB service stopped, or `npm run setup:mongo --prefix server` reports a problem. The runner retries by itself. |
| Log says "Cannot listen on port 4000" | Another program uses the port. Change `PORT` in `server\.env`, re-run `add-firewall-rule.ps1`. |
| `backup.log` shows FAILURE | Read the message on that line. Most often the Database Tools are missing or the disk is full. |

## Scripts reference

| Script | Admin | Purpose |
| --- | --- | --- |
| `npm run install:all` | no | Install server and client libraries (needs internet) |
| `npm run build:all` | no | Build the client into `client\dist` |
| `npm start` | no | Run in production mode (one process, app + API) |
| `npm run check:config --prefix server` | no | Check `server\.env` like production does |
| `npm run setup:mongo --prefix server` | no | Report bindIp; create replica set `rs0` if needed |
| `npm run seed:admin --prefix server` | no | Create the first admin (once) |
| `npm run verify:restore --prefix server -- <db1> <db2>` | no | Compare two databases (read only) |
| `deploy\windows\register-app-task.ps1` / `unregister-app-task.ps1` | yes | Start-up task on/off |
| `deploy\windows\run-app.ps1` | no | What the start-up task runs (restart loop + log rotation) |
| `deploy\windows\add-firewall-rule.ps1` / `remove-firewall-rule.ps1` | yes | Port open on Private networks |
| `deploy\windows\backup.ps1` | no* | One backup now (*must be able to write to the backup folder) |
| `deploy\windows\restore.ps1` | no | Restore a backup into a named database |
| `deploy\windows\register-backup-task.ps1` / `unregister-backup-task.ps1` | yes | Daily backup task on/off |
