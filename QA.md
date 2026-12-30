> Historical procurement checks. For the current release and test counts see IMS-QA.md.

# QA and release notes

## Automated verification

Run npm run check with Node 24. This runs ESLint, TypeScript, Node tests and a Next.js production build. The 54 tests cover routing, identity, RFQ fields, store scope, receipt validation, amount precision and conversion preconditions.

Separate Chromium smoke testing used intercepted endpoints with synthetic data and the production build. It exercised all twelve documented methods and routes, bearer headers, RFQ edit and Excel creation, GRN preview, an over-limit rejection, priced multipart submission, conversion, vendor expansion, purchase details and invoice download. No live records were changed. Browser harness and private API data are excluded.

Checked the GRN form and list, expanded purchase history and All Invoices at 320, 390, 768, 1024, 1280, 1560 and 2048 CSS pixels. Checked desktop renders against supplied screenshots and tested document width for horizontal overflow. This is visual QA, not an assertion of pixel identity on every browser.

## Differences and contract boundaries

- The screenshots show a super admin profile. These pages use actual employee identity and permissions. The existing sidebar remains visible on desktop. Narrow tables become cards.
- Purchase Return.webp shows the history page with a disabled Create Return control. The handoff excludes returns and has no supplier master creation route. Both independent actions remain disabled. Null return totals render as a dash.
- Supplier details come from the approved RFQ. The phone value is shown only if available from draft contact remarks. There is no supplier autosave endpoint. GRN uses receiving date and GST percentage. Invoice date is submitted during conversion. The server computes authoritative amounts.
- The API specifies a single quantity per received line. Confirm accepted-only posting with operations. There is no separate rejection ledger. Confirm multiple-supplier RFQ behavior, PO reference mapping, contact remarks and creator ID format before rollout.
- Verify actual list and detail response fields against staging, especially action flags, pricing, inventoryPosted, GRN summary keys, invoice pagination and invoice MIME types. Confirm CORS for employee JWT requests and blob previews on Safari and physical devices.
- Use separate Purchase, Inventory and Sales accounts in staging. Confirm 403 handling, tenant boundaries and expired sessions. Test duplicate receipt retries, concurrent receiving, rejection, partial delivery and full completion. Confirm exactly one stock entry per approved line and zero additional entries on conversion with server-side records. Verify browser print and download using real test invoices.
