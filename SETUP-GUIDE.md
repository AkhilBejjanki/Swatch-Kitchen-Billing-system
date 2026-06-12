# Swach Kitchen Setup Guide

## 1. Install Node.js on Windows

Install Node.js 20 LTS from `https://nodejs.org/`.

## 2. Install Epson TM-T82III Driver

Download the Windows driver from Epson Download Center:

`https://download-center.epson.com/softwares/?device_id=TM-T82III&language=en&os=WIN1164`

Install `EPSON Advanced Printer Driver 6 for TM-T82III`, then restart the laptop.

## 3. Copy Project Files

Place the project at:

`C:\SwachKitchen\`

The print server must be at:

`C:\SwachKitchen\printserver\`

## 4. Install Dependencies

Open PowerShell as Administrator:

```powershell
cd C:\SwachKitchen
npm install
npm run build --workspace printserver
```

## 5. Find USB Vendor ID and Product ID

1. Open Device Manager.
2. Find the Epson TM-T82III printer under Printers or Universal Serial Bus devices.
3. Open Properties.
4. Go to Details.
5. Select Hardware Ids.
6. Note `VID_` as `PRINTER_USB_VENDOR_ID` and `PID_` as `PRINTER_USB_PRODUCT_ID`.
7. Convert each hex value to `0x` form, for example `VID_04B8` becomes `0x04b8`.

## 6. Configure Print Server

Create `C:\SwachKitchen\printserver\.env`:

```env
PORT=5000
PRINTER_USB_VENDOR_ID=0x04b8
PRINTER_USB_PRODUCT_ID=0x0202
RAILWAY_API_URL=https://your-railway-api.example.com
```

## 7. Configure Crash Recovery

Install PM2 and Windows startup support:

```powershell
npm install -g pm2 pm2-windows-startup
pm2-startup install
```

Run:

```powershell
cd C:\SwachKitchen\printserver
pm2 start server.js --name swach-printserver --time
pm2 save
```

## 8. Place Startup Script

Copy `start-swach.bat` to the Windows Startup folder:

1. Press `Win + R`.
2. Type `shell:startup`.
3. Copy `start-swach.bat` into that folder.

The script assumes this exact path:

`C:\SwachKitchen\printserver\`

## 9. Verify First Test Print

1. Restart the laptop.
2. Wait 30 seconds.
3. Open `http://localhost:5000/health` in Chrome.
4. Confirm the response says `ok: true`.
5. Open the Swach Kitchen app.
6. Log in as staff.
7. Print one test bill.
8. Confirm both customer and kitchen portions print correctly.

## 10. Deployment Environment Variables

Frontend on Vercel:

```env
VITE_API_URL=https://your-railway-api.example.com
VITE_PRINT_URL=http://localhost:5000
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Backend on Railway:

```env
PORT=4000
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
JWT_SECRET=use-a-long-random-secret
FRONTEND_ORIGIN=https://your-vercel-app.vercel.app
ADMIN_EMAIL=admin@swachkitchen.local
ADMIN_PASSWORD=replace-with-strong-admin-password
STAFF_EMAIL=staff@swachkitchen.local
STAFF_PASSWORD=replace-with-strong-staff-password
```

## 11. Seed Admin And Staff Users

After Supabase migrations have run and backend env vars are configured, run:

```powershell
cd C:\SwachKitchen
npm run seed:users --workspace backend
```

This creates the Supabase Auth users and the matching `public.users` rows with the same user IDs.
