# IMS V3 frontend • RFQ and Sales verification

Source baseline is IMS-RFQ-Sales-Final.zip with the inventory fixes. This release is a full Next.js client for the existing external backend. No backend deployment or live database write was performed.

## Windows and staging

Use a clean directory with Node 24 x64. Keep local changes and private environment settings separate. The example URL points to the existing Render backend. Choose a staging origin before write tests. Never put passwords or tokens in public variables.

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.ims.example .env.local }
npm.cmd ci --include=optional
npm.cmd run dev
```

Set NEXT_PUBLIC_IMS_API_URL in .env.local before starting. Restart dev or rebuild after changes. The shared authenticated client adds /sql/v3 once and resolves /api requests on the same origin. All business records come from API responses or the user's own entries. The login illustration no longer contains sample business figures. Test data is confined to tests and QA scripts.

## RFQ and receipt decisions

| Server evidence | UI |
| --- | --- |
| Pending or rejected RFQ | View RFQ if allowed |
| Approved and canConvertToGRN is true | Fill GRN Details after checking available quantities |
| Partial receipt | Show remaining receipt action only when the backend permits it |
| GRN awaiting approval | GRN pending, with invoice actions when allowed |
| Approved, priced, posted GRN with conversion permission | Convert Purchase. Recheck details before submitting |
| Conversion confirmed | Purchased, View Purchase and original invoice controls according to permissions |
| Missing or failed GRN linkage | No invented invoice ID. A failed read offers Retry GRNs |

The company inputs were removed from both RFQ steps. The request retains companyName from the authenticated employee or verified dashboard. The required delivery address and optional supplier remain editable. The sidebar constrains long names and exposes the full name on hover. The RFQ cards follow the supplied three-card design. Converted uses a backend count or a complete, unfiltered set of linked RFQs. A missing total displays a dash. A completed receipt by itself never proves purchase conversion.

Store RFQs and GRNs are linked by RFQ ID or by store-scoped RFQ number when the identifier is absent. Multiple GRNs remain separate. The fallback may fetch multiple GRN pages. A joined server projection would reduce this cost for large stores. Invoice retrieval uses the GRN UUID, authenticated binary download and PDF/JPEG/PNG signature checks. See README.md for the 12 procurement routes.

## Sales API map

Paths below are relative to /sql/v3/sales. The latest create_quotation flag takes precedence over the older example in the attachment.

| Method and path | Behavior |
| --- | --- |
| GET clients, GET items | Customer search and branch product selection. Catalog pages load in batches. Product search and category filtering use the loaded products |
| POST clients-create | New customer. This writes immediately |
| POST qt-preview | Draft review with server GST, line amounts and totals. Checks customer, mode, stock IDs, quantities and any explicit rates |
| POST qt-gen | One creation request per submit with an in-flight lock. Only create_quotation, client, relevant document fields and products are sent. No client GST |
| PUT approve/{quotationId} | Approve an available existing quotation to create an SO |
| GET sales-orders, GET sales-orders/{id}, GET sales-orders/{id}/pdf | Employee register, detail with summed ordered quantities and protected PDF |
| PATCH sales-orders/{id}/actions/confirm | Confirm pending SO before packing |
| GET sales-orders/{id}/packing-form | Read packing information for an eligible order |
| GET packing-lists and packing-lists/pending | All and admin pending lists, with store filters. View PL from an SO uses sales_order_id on the all-list endpoint |
| PATCH packing-lists/{id}/approve or /reject | Admin only with action flags. Approval sends an empty object. Rejection sends a trimmed 1–500 character reason. Reload list after a decision. DC is server-generated |
| GET delivery-challans | Paged history by status and admin branch. Current data is requested on opening the list |
| GET pl/{id} or dc/{id} with /json, /pdf or /html | Document endpoints use the PL identifier. DC links from approval and document links use validated API paths. HTML preview is sandboxed |
| GET sales-orders/{id}/documents | Per-order PL, DC and invoice tabs with search, dates and status. Invoice details use the returned data envelope. Unavailable links are disabled |

## Boundaries to verify before release

- The PL creation path was supplied without its POST schema. Prepare draft stays local. There is no guessed server write. Invoice issuance, E-way entries, returns and manual workspace DC remain drafts unless an optional compatible ledger is configured. Server DC creation happens through approval. Issued invoices can be viewed and downloaded.
- No full quotation-history GET contract was supplied. The quotation working list uses submitted records in this tab or a configured ledger. Sign-out clears local working copies. Admin SO uses the original company-scoped dashboard. For a cross-company response select a store. The client rejects mismatched scope.
- Product update and delete paths, aggregate analytics, password recovery and optional ledger adapters require confirmed endpoints. Missing configuration is not substituted with sample records.
- A client-side submit lock cannot guarantee backend idempotency after a network timeout. Check the server listing before resubmitting an uncertain write. Review actual staging permissions, CORS, response fields, pricing, file contents and persistence after login.
- The original design assets for a company logo and profile picture were unavailable. Initials are computed from account data. The reference was used for positioning and typography.

## QA evidence

ESLint, TypeScript, 85 Node tests and the Next.js 16.5.3 production build passed on Linux Node 24. Sales and procurement browser tests used Chromium with intercepted responses. Inventory creation used a local SQLite API. The example payloads parsed for two orders, two packing lists, one pending PL, two delivery challans and six related documents. Windows and the live deployment remain unverified.

- RFQ browser checks covered a long company name, 360 to 2048 CSS pixels, removal of buyer input, create request and receipt preview. Over-receipt was rejected. Multipart GRN submission, conversion request, and invoice download signature were checked.
- Sales browser checks covered login, customer selection and creation, stock selection, duplicate validation, preview and creation for both modes, quotation approval, SO details and confirmation, document navigation, invoice details, packing form, PL download, DC detail, admin approval and rejection, filters, error recovery, pagination and theme.
- Navigation checks covered eight employee permission combinations and four super-admin views. Mocked tests are not evidence of live writes, PDF rendering or every server response.

## Repeat on your machine

Run npm.cmd run check to repeat lint, types, unit tests and build. The Windows monitor needs no Python. From another terminal while dev runs on port 3000, use the following commands.

```powershell
npm.cmd install --prefix .ims-tools playwright
node ims-watch.cjs
```

The monitor opens Edge or Chrome. If unavailable, install Chromium using the command it prints. Submissions are real. Use the test value in a searchable text field on staging. PREVIEW is a calculation. WRITE ACK only confirms the HTTP response. Type fresh to open a new session, sign in again and find the record. Verify its ID, changed fields, status and uploaded invoice. Use next for a different marker and quit to exit. A marker match alone cannot prove every field was persisted.

Optional developer regression scripts under qa require Python Playwright and Chromium. Start the built app on port 3101, run python qa/sales.py and repeat with RFQ=1 or MATRIX=1 in the environment. They intercept API calls. They do not test production persistence.

## Inventory IN verification

The local browser run saved two rows, retrieved the receipt list and one detail, and opened product and summary views. Inventory page widths checked were 320, 360, 390, 768, 1024, 1280, 1440 and 2048 CSS pixels. The local service models expected responses. Live server behavior remains unverified.
