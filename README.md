# IMS V3 • Inventory, procurement and sales

Use Node 24 and a fresh directory. Preserve your own environment settings. The UI uses the existing sidebar, access checks and menu. See qa/screens for desktop and mobile examples using test data.

## Run with your existing IMS account

From the extracted project root in Windows PowerShell, install dependencies and start Next.js. Reuse your existing .env.local if it contains the correct backend origin. The supplied example points to Render. Saving against that server may change real inventory.

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.ims.example .env.local }
npm.cmd ci --include=optional
npm.cmd run dev
```

Open http://localhost:3000/login. Inventory → Add New Item opens the receiving form. Inventory → Inventory IN opens the receipt list, receipt details, product totals and summary. Both stock tables show Units and Size after Quantity. The existing employee stock list stays separate from the receiving history.

## Inventory IN contract

- POST /api/inventory-in is the default when NEXT_PUBLIC_PRODUCT_CREATE is unset or blank. Remove stale demo overrides. GET /api/inventory-in, /api/inventory-in/:id, /api/inventory-in/summary and /api/inventory-in/products use the same backend origin and existing authenticated session. These routes do not use the /sql/v3 prefix.
- Only paths were provided. Send one camelCase object per row, based on the supplied InventoryIn model. The server is expected to assign inventoryInNumber, creator, company and branch. The frontend checks for success=true. Confirm the payload, permissions, image handling and response shapes on staging. Do not resubmit an uncertain operation until you check Receipts.
- NEXT_PUBLIC_INVENTORY_IN_FORMAT=auto sends JSON by default and multipart/form-data with productImage when a file is selected. Set json or multipart to force a format. Restart or rebuild after changing public environment settings. The client never retries a write using another encoding.

Example JSON without an image

```json
{"productName":"Wire","productCode":"QA-001","category":"Electrical","quantity":10,"uom":"Mtr","hsnCode":"85444999","size":"2.5"}
```

## Local inventory test

Run these commands from the folder containing package.json.

```powershell
npm.cmd ci --include=optional
node qa/product-demo.mjs --seed
node qa/product-demo.mjs
```

Open http://127.0.0.1:3101/login with qa@example.com and ExampleLogin123! only in the local demo. Go to Inventory, then Add New Item. For multiple rows, scroll across the form on desktop or down the fields on mobile. Enter unique product codes. Save Products posts each row separately. A failure leaves confirmed rows marked as saved. Check the inventory before retrying an ambiguous failure. The local SQLite database stays under data. Stop the demo with Ctrl+C before starting regular development.

## Integration notes

- The local demo serves inventory only. Use the normal environment for other modules. The example backend points to Render. Use a staging account for write tests. Public environment values are compiled into the browser build.
- Only configure update and delete templates with verified endpoints. The sales items endpoint is a read operation.
- Inventory search, stock filters and creation dates apply to the loaded page. Summary figures come from the API. Size falls back to a square millimetre value in the product name for display only.
- Purchase History opens local supplier and purchase return drafts. JSON export creates no backend record. Packing list submission needs the POST body contract. The admin approval flow for existing lists uses the supplied API and the server creates the DC.
- Run npm.cmd run check to repeat lint, type checks, unit tests and build. The inventory browser script requires Python Playwright and a running local demo. Browser captures use synthetic records. No production deployment is included.

> Start with IMS-QA.md for the latest release, UI measurements, test results and API limitations.

# IMS workspace frontend
 
For the Sales update, see [SALES.md](SALES.md) for setup, routes, draft behavior, API handoff and QA.

Extract into a fresh folder. Use Node.js 24 and run in PowerShell from the package.json folder.

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.ims.example .env.local }
npm ci
npm run dev
```

Open http://localhost:3000/login with an active employee account. Employee pages use /workspace/user/dashboard, /workspace/user/inventory, /workspace/user/rfq and /workspace/user/grn. A refresh can require another login because the session lives in memory.

For a release build run `npm run check` then `npm start`. Set the public environment values before building. Keep credentials out of all NEXT_PUBLIC variables. The API must allow the frontend origin. Read IMS-QA.md before connecting write actions to production.

## Employee procurement

The client uses NEXT_PUBLIC_IMS_API_URL as the backend origin. The example points at production. For local testing set it to http://localhost:8000 and allow the frontend origin in the backend CORS configuration. Public settings are captured at build time.

1. Open /workspace/user/rfq. Purchase employees can create requests. Sales can read and receive where the controller grants access. The authenticated profile must have company_id and branch_id with access to that branch. Use the RFQ number for details. The pending creator can edit dates, terms, remarks, material descriptions and quantities before receiving.
2. Add materials manually or import the first sheet of RFQ-Items.xlsx. Import accepts up to 500 lines and 2 MB. Use text for codes with leading zeros. The optional product details section supports brand, family and HSN. The item name becomes the code if left blank. Supply the real code for catalog matching. Leave unused lines empty.
3. The authenticated company is resolved automatically. Enter delivery information. Supplier search uses the current RFQ page. A supplier added here belongs to this draft. The API has one supplier per RFQ. Multiple selections create independent requests for the entire quantity. Receive only against the winning request. Each confirmed request prints separately. If a batch stops, check the RFQ list for committed records before resubmitting. Leaving the editor discards unsaved data.
4. Once approved, use Fill GRN Details on an eligible RFQ. The preview fixes codes, units and available quantities. Enter actual category, received amount, unit price and GST. Accepted defaults to received. Only accepted quantity goes to the server. Rejected quantity is informational. Choose the original invoice in PDF, JPEG or PNG format. An unchanged retry retains the request UUID. Refresh after conflicts.
5. Open /workspace/user/grn for approval state, details, protected invoice access and conversion. Click the GRN number for details when allowed. Only Purchase users with permission to convert can submit an approved, priced, posted GRN. Supply the actual invoice date and a stable supplier code when GSTIN is absent.
6. Open /workspace/user/purchase for history, vendor expansion, invoice paging and full details. Export downloads the displayed vendor page as CSV. Inventory-only employees have read access to GRNs and purchases. Approval and stock posting are backend operations.

## API map

All requests use the active bearer session. The store prefix below is /sql/v3/companies/{company_id}/stores/{branch_id}. Detail paths use returned UUIDs.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | /api/rfq | Create with server-assigned numbers and item IDs |
| GET | {store}/rfqs | Search, filter and paginate RFQs |
| GET | /api/rfq/{id} | View RFQ |
| PUT | /api/rfq/{id} | Edit pending RFQ |
| GET | /api/rfq/{id}/grn-preview | Availability and approved material data |
| POST | /api/grn | Multipart data JSON string plus invoice file |
| GET | {store}/grns | GRN summaries and actions |
| GET | /api/grn/{id} | Receipt details and conversion prerequisites |
| GET | /api/grn/{id}/invoice | Original invoice blob |
| PATCH | /api/grn/{id}/convert-purchase | Convert without reposting inventory |
| GET | {store}/purchases | Vendor history and supplier-specific invoice pages |
| GET | {store}/purchases/invoices/{grnId} | Purchase invoice details |

Source is under src/features/purchase and src/features/rfq. Theme tokens are in src/app/theme.css. Existing dashboard and inventory use the V3 employee endpoints. The optional product update and delete paths use literal {id} for the record ID. See SALES.md for connected sales operations and draft limits.
