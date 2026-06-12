# Phase 11 Testing & Hardware Checklist

## Epson TM-T82III

1. Install the Epson TM-T82III Windows driver.
2. Connect the printer by USB.
3. Confirm the printer appears in Windows Device Manager.
4. Record the USB Vendor ID and Product ID.
5. Put those IDs in `C:\SwachKitchen\printserver\.env`.

## End-to-End Tests

1. Start the Railway backend and local print server.
2. Log in as staff.
3. Add an item, select a variant, select Cash, and print.
4. Confirm the customer copy and kitchen copy are on one receipt.
5. Print 20 consecutive bills and confirm token numbers increment.
6. Change the system date to simulate midnight and confirm token resets to `#001`.
7. Disconnect Wi-Fi, bill 3 customers, reconnect, and confirm queued orders sync.
8. Log in as admin from a phone browser and confirm dashboard, reports, and exports work.
9. Compare report totals against the printed test bills.
