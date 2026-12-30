> Previous build only. Read IMS-Audit.md for current results and changes.

# IMS workspace QA | 30 December 2026

The release passed npm run check on Linux with Node 24, including ESLint, TypeScript, 63 Node tests and a Next.js 16.5.3 production build. Chromium exercised that build with intercepted API calls and synthetic users. No production data was written. This is frontend verification. Live permissions, persistence and backend response compatibility require staging.

## Issues and disposition

| Finding | Change or boundary |
| --- | --- |
| Sales had its own frame overrides. Navigating between modules changed rail spacing. | Shared workspace frame, sticky scrolling rail, top bar and theme variables. |
| Collapsed labels and Sales children competed for limited space. | Icon-only rail with accessible labels and a Sales menu. Collapse preference is scoped to the user. |
| The active parent and child could both appear selected. | Single current item. Sales keeps its group styling when a child is selected. |
| Employee Management overflowed the admin rail at 1024 px. | Narrower link padding and natural long-label wrapping. Rechecked all four admin destinations. |
| Some inventory-only shortcuts pointed to restricted workflows. | Limit shortcuts and creation controls by permission. Menu rules and direct URL policy have automated coverage. |
| Dashboard users with no modules had no clear next step. | Explicit no-access state. No business modules exposed. |
| Inventory counts were buried in filters and the heading repeated. | Separate responsive summary and a single page title. |
| RFQ's fourth metric wrapped onto a row by itself. | Four cards on wide screens and two per row below 1180 px. GRN and Purchase use three columns on desktop. |
| Card padding, radii, icon size and numeric alignment varied. | Shared theme variables and responsive metric styles. Dense data areas can scroll internally. |
| Sales counts, pending actions and invoice navigation needed to reflect real data. | API totals, null returns shown as N/A, linked customer orders, visible invoice destination and state-based actions. |
| Large customer lists loaded unnecessary pages. | Ordinary dashboard uses server search and five-row paging. Aggregated views can still require multiple 100-row requests. |
| Company and branch scope could be confused. | Employee requests omit both IDs. Admin requests send only the selected ID. Validate response scope. |
| Customer and quotation forms previously used drafts. | Connected client creation and quotation or direct order submission. Validate stock IDs, duplicate lines, quantities and mode-specific fields. |
| Old build logs showed unresolved jsPDF and Excel imports and a stale RFQ list component. | Dependencies included in package and lockfile. The current procurement screen replaces obsolete RFQ.tsx. Extract separately to avoid retaining that file. |

## Permission checks

Each profile sees Dashboard. Profiles with at least one permission also see Reports. Settings and logout are separate controls. The table lists the other parent destinations tested. A visible entry does not grant write access.

| Employee permissions | Other destinations |
| --- | --- |
| None | None |
| Sales | RFQ, Sales |
| Purchase | RFQ, GRN, Purchase |
| Inventory | Inventory, GRN, Purchase |
| Sales + Purchase | RFQ, GRN, Purchase, Sales |
| Sales + Inventory | Inventory, RFQ, GRN, Purchase, Sales |
| Purchase + Inventory | Inventory, RFQ, GRN, Purchase |
| All three | Inventory, RFQ, GRN, Purchase, Sales |

Sales-only staff can access eligible receipt actions through RFQ. Purchase enables RFQ creation. Inventory-only access to GRN and Purchase is for reading. The backend remains responsible for authorization. Super Admin was checked on Dashboard, Store Overview, Employee Management and Sales, including company and store scope changes. Admin Sales is read-only.

## Browser coverage

- Checked visible links, active destination, compact rail, drawer and document overflow across the eight employee profiles at 1440 and 360 px. All-permissions employee routes also ran at 2048, 1280, 1024, 768 and 390 px. The four admin destinations ran at 1440, 1024, 768 and 360 px. These checks cover parent routes. Every nested form was not tested at every size.
- Tested pagination, search, simulated 403 and recovery, invalid date range, status filtering, theme change, mobile orders and intake, customer drill-down and browser Back.
- Submitted synthetic customer, direct order and quotation requests. Checked duplicate stock rejection, total with GST and returned identifiers. Exercised local packing, approval draft, DC, invoice, E-way entry and return. Checked the downloaded PDF signature.
- At 2048 px the Sales dashboard started at x=416 against x=415 in the screenshot. Metric cards, toolbar and table started at y=407, 756 and 847 against 407, 757 and 848. These are selected anchors, not a full image comparison. Initials, data, role-specific links and icons intentionally vary from placeholder artwork.

## Outstanding before live rollout

1. Confirm POST for clients-create, CORS, actual response fields, store membership and role middleware on staging. Verify a customer, quotation and direct order after signing back in. Canceling an order does not undo a customer already created.
2. Verify inventory IDs match qt-gen stock IDs. Without Inventory permission the user enters stock IDs manually. A dedicated sales stock search, historical quotation list and existing-quotation conversion API are still needed.
3. Packing, DC, invoice, E-way and return changes are session drafts. They do not post stock, issue official PDFs or generate government numbers. Backend contracts are still needed. Dashboard return counts remain server-owned.
4. Test Windows native SWC installation, real devices, Safari and Firefox separately. The production build ran on Linux. This archive is based on the saved IMS workspace and cannot include unshared local edits.

## Repeat locally

Use a fresh folder and Node 24. Copy .env.ims.example to .env.local before building. The example points to production. Use a staging origin for manual writes. Run npm ci, then npm run check. For the intercepted tests start the local production server and run the browser commands in a second terminal from the project root.

```powershell
npm start -- --hostname 127.0.0.1 -p 3101
```

```powershell
python -m pip install playwright
python -m playwright install chromium
python qa/sales.py
$env:MATRIX = "1"
python qa/sales.py
Remove-Item Env:MATRIX
```
