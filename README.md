# AMi Purchasing

A complete offline-first Purchasing & Payment Management application for AMi Technologies. React, Vite, Tailwind CSS, Dexie/IndexedDB, Recharts, jsPDF and html-to-image. No cloud account, external API or server database is used.

## Install and start

Requirements: Node.js 20+ and npm (or Bun).

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. For a production build:

```sh
npm run build
npm run preview
```

Run tests with `npm test`.

## First-time setup

1. Open the application in a modern browser.
2. Create the single administrator name, username and password. No production password is hardcoded.
3. Add a supplier, then record purchase invoices.
4. Record cash, bank transfer or cheque payments and allocate them to outstanding invoices.

Passwords are salted and hashed with PBKDF2-SHA256. The login session is held for the browser tab session. There is no public registration.

## Local database location

Records are stored in the browser's IndexedDB database named `ami-purchasing-local`, inside the current browser profile and site origin. Data is not stored in the source folder and is never uploaded. Using a different browser, browser profile, device, or site origin opens a separate workspace.

The database includes users, suppliers, invoices, payments, payment allocations, cheques, cheque allocations, cheque status history, activity logs and settings. Amounts are integer LKR values and dates are stored in ISO format.

## Financial workflow

- Cash and bank transfers settle allocations immediately.
- Pending and returned cheques never count as successfully paid.
- Passing a cheque settles its allocations; returning it reverses those settlements.
- One payment or cheque can settle multiple invoices, and one invoice can receive multiple payments.
- Pending and passed cheque allocations reserve invoice balance to prevent over-allocation.
- Achieved invoices are hidden from new payment allocation lists.
- Suppliers and invoices with financial history cannot be deleted. Payment deletion is explicit and logged.

## Backup and restore

Open **Settings → Local database backup**.

- **Create & download backup** writes a complete, human-readable JSON backup directly to the device.
- **Restore from JSON backup** validates the format, tables, relationships, amounts and allocation limits before replacing anything.
- Restoration runs in one IndexedDB transaction. If it fails, the previous database remains unchanged.
- Keep backups in a safe place: they include financial data and the administrator's password hash, not the plain password.

Regular backups are strongly recommended. Clearing browser site data deletes the local workspace.

## Offline installation

The application includes a web manifest and a guarded service worker. Offline support is active only in an eligible published production deployment, not in the Lovable editor or development preview. Open the published app once while online, allow installation when the browser offers it, and then normal operations can run without internet.

To disable the app service worker in a production browser, open the app once with `?sw=off`.

## Reports and exports

The Reports page downloads or prints A4 PDFs for invoices, payments, payment methods, combined activity, outstanding invoices and upcoming/passed/returned cheques. Every record matching the filters is exported. Analytics and individual charts can be downloaded as PNG images.

## Troubleshooting

- **Records appear missing:** confirm you are using the same browser profile and site address, then restore a recent backup if necessary.
- **Invoice cannot be deleted:** remove its payment history only through the explicit payment/cheque deletion workflow, or retain it for audit purposes.
- **Invoice amount cannot be reduced:** active cash, transfer, pending-cheque and passed-cheque allocations must not exceed the new amount.
- **Cheque cannot pass:** its allocations would exceed an invoice's available balance; edit the payment allocations first.
- **Offline mode is unavailable:** publish the production app and open it once online; the editor preview deliberately does not register offline caching.
- **Storage protection:** use Settings → Request persistent storage where supported, and keep regular JSON backups.
