# Suuq Voice stall kiosk

The kiosk records sales on the device, caches the stall catalog, and sends signed
events to the Suuq Voice API when connectivity returns. The cloud remains
authoritative. Conflicts stay in the queue history for a person to review.

## Run locally

From the repository root, with Node.js 18 or later and npm

```powershell
npm ci --prefix edge/app
npm run build --prefix edge/app
npm start
```

Open http://localhost:3000/kiosk/ . Enroll with a label, market and seller ID.
For the seeded demo, use **Ashewa** and **u-hanan**. Enrollment requires a
connection. The device secret is saved locally and is never displayed by the UI.
Keep the tablet safe and do not share its browser storage.
For production enrollment, an administrator supplies their existing session
token in the optional token field. It is sent to the registration endpoint and
is not saved by the kiosk.

For development, keep `npm start` running in one terminal and run
`npm run dev --prefix edge/app` in another. Open http://localhost:5177/kiosk/ .
The dev server proxies API requests to port 3000.

## Offline operation

The production build registers a service worker that caches the kiosk's static
assets after the first successful online load. The catalog and sale queue are
stored in browser localStorage. Sales remain queued across reloads. The worker
does not cache API responses or credentials. Offline reopening requires a
successful service-worker installation and a secure context, such as localhost
or HTTPS. Web Crypto signing also requires a secure context. Use HTTPS for a
tablet accessing a separate host. Browser storage can be cleared by the user
or browser, so sync regularly and use managed secure device storage in production.

The API's signed catalog is market-wide. The kiosk intersects it with the public
seller listing endpoint to show the enrolled stall's listings. This is a UI
filter. Production enforcement of seller ownership must also be provided by the
server's sync endpoint. Production enrollment requires an authorized operator.

## 90-second demo

1. Enroll on Ashewa as `u-hanan`. Open Catalog and show the cloud versions.
2. Select Sell, then **Simulate offline**. Record three sales and open Queue.
   The pending count grows and local availability decreases.
3. Select **End offline simulation**. The kiosk attempts to sync automatically.
   Open Queue to see the applied sales.
4. In Sell, open **Demo controls**, select the stale-version option, and record
   another sale. Select **Sync now**. Queue shows the conflict and cloud stock.
5. Select **Review and re-enter**, check the refreshed stock and record the
   corrected sale. Sync again. The original remains in history and the
   replacement has a new event ID.
6. Try clicking Sync twice quickly. The in-flight guard prevents concurrent
   submissions. The server also deduplicates retries by event ID.

The CLI reference demo remains available with `npm run edge` from the root.
Its device files are git-ignored. Do not commit device credentials.

## Verify

```powershell
npm test --prefix edge/app
npm run build --prefix edge/app
npm test
```

The kiosk tests cover queue behavior, re-entry, language messages, server
signature compatibility, seller filtering and rendered views. The root suite
also tests server-side conflict detection and idempotency.

Translations are initial UI translations and should be reviewed by native
speakers before production use.
