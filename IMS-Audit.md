# IMS frontend audit • 30 December 2026

Based on IMS-Workspace-Reviewed.zip and the supplied Sales reference and API notes. This is a complete source tree. Compare with unshared local edits before merging. Older QA notes inside the archive describe earlier builds.

## Run on Windows

Extract to a new folder. Open PowerShell in the folder containing package.json with Node 24 x64 and npm on PATH. Run .\Setup-IMS.ps1 or use the commands below. The script refreshes dependencies and checks native SWC on Windows. Windows execution has not been verified here.

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.ims.example .env.local }
npm.cmd ci --include=optional
node -e "require('@next/swc-win32-x64-msvc'); console.log('SWC loaded')"
npm.cmd run dev
```

Open http://localhost:3000/login and navigate to /workspace/user/sales with a Sales employee account. The example environment targets production. Set NEXT_PUBLIC_IMS_API_URL to staging before making test writes. Restart dev or rebuild after a public env change. Do not put credentials in NEXT_PUBLIC variables. Reuse your existing .env.local after checking its origin. No credentials or node_modules are bundled.

## Findings and changes

| Area | Finding and disposition |
| --- | --- |
| Sidebar | The company block varied abruptly at Tailwind breakpoints. Employee and admin versions now share responsive sizing and truncation. At 2048 px the company label is 17 px, the name is 22.7 px at weight 500 and the navigation is 20 px. The reference box is about 324 × 80 px. The rendered box was about 325 × 81 px. |
| Layout | Two extra metric margins displaced the cards by 65 px. Fixed both. Adjusted rail height, logo size, profile alignment, heading spacing, action color and expanded rows. Added View all SO after a two-order preview. |
| Measured positions | At 2048 CSS pixels the main column begins at x 416. Header y 23, cards y 342, filters y 691 and table y 782. Reference estimates are x 415, y 23, 342, 692 and 783. The page height depends on returned records. |
| Design limits | Inter Variable, existing theme blue #0956A3 and responsive sizing approximate the image. Actual company, designation, account and permissions take priority. Company and profile initials remain because no authenticated image fields or original assets were supplied. The existing Invoice and Reports destinations and module-specific icons are retained. |
| Data audit | Source scan found no hardcoded backend origin under src. Protected requests use the shared Axios client and bearer session. The origin comes from NEXT_PUBLIC_IMS_API_URL, with /sql/v3 added once. Paths remain relative. The optional /api product prefix uses the same origin. Public login artwork includes illustrative figures. Test fixtures are isolated under qa and tests. No mock customer, product, order or dashboard data is injected into the signed-in Sales UI. |
| Sales products | Removed the Inventory permission dependency. Sales employees load GET sales/items in pages of 100. Category and text narrow the stock ID suggestions locally. The form uses stock_id, available quantity, unit_price before rate and GST. It blocks unknown IDs, duplicate lines and excess quantities. Large catalogs may take several requests. |
| Orders | Employee Sales Order now reads GET sales/sales-orders with search, page, limit and status. Date filter is omitted as documented. The order list supports detail, numeric string conversion, INR totals and simultaneous Create PL and View PL when eligible. Admin SO retains the company-scoped dashboard because the all-orders notes omit company scoping. |
| Packing lists | GET sales/packing-lists supports server search, status, page, customer ID, order ID and date range. Inventory can reach it from Inventory. Admin store selection adds branch_id. Company or branch mismatches are rejected. For an admin response spanning companies select a store first. |
| PL actions | Protected JSON and PDF use sales/pl/{id}/json and /pdf. Approval and rejection use PATCH sales/packing-lists/{id}/approve or /reject with admin role, server flags and confirmation. A real backend must enforce all permissions. |
| Local state | The dashboard, client creation and quotation/direct order submission use the existing API. New documents are also cached per tab. Workflow & drafts opens this working set. Quotation history is incomplete without a ledger endpoint. A refresh can require login. |
| Missing contracts | Create PL loads GET sales/sales-orders/{id}/packing-form. The supplied notes identify POST sales/sales-orders/{id}/packing-lists but omit its request schema. Prepare draft only saves a working copy. Draft review cannot authorize a real dispatch. DC, invoice, e-way and return creation remain drafts by default. No stock or tax posting occurs through these drafts. Generated SO PDFs are local summaries unless a verified service is configured. |
| Optional services | Product writes, aggregate analytics, account recovery and remote document ledger routes need confirmed paths and compatible payloads. Blank values keep unavailable services disabled or in their existing preview state. See .env.ims.example and SALES.md. |
| Windows | The lockfile contains the matching 16.5.3 Windows x64 SWC dependency. The archive excludes platform-specific installed packages. Installation cannot repair a damaged Windows Node or PATH configuration. |

## Verification

- Linux Node 24, Next.js 16.5.3 production build including TypeScript, lint and 67 passing Node tests. A temporary OS interface shim allowed the test server to start inside this restricted environment. It is excluded from the project.
- Parsed the supplied example responses for two orders, two packing lists and two products. No documentation samples were copied into production screens.
- Chromium with intercepted requests covered login, Sales, customer creation, direct order, quotation, duplicate products, PL form read, JSON, PDF request, admin decisions, draft chain, returns, search, filters, paging, theme, sidebar collapse, mobile navigation and admin scope. Mock PDF tests check file signature and download behavior. These checks do not certify actual documents or live database writes.
- Before release, verify staging CORS, role enforcement, user and store mapping, actual PL detail and decision responses, and persistence after re-login. Check the optional routes before enabling them. RFQ, GRN and Purchase live writes were not repeated.
- Permission matrix passed for all eight Sales, Purchase and Inventory combinations, plus admin Dashboard, Store Overview, Employee Management and Sales. Width checks covered 360, 390, 768, 1024, 1280, 1440 and 2048 px across the suite.

## Repeat the checks

Run npm run check. For browser regression, start the production build on port 3101 with npm run start -- -p 3101, install Python Playwright and Chromium, and run python qa/sales.py in a separate shell. Set MATRIX=1 in that shell to run the permission suite. Set CHROMIUM to the installed executable if needed. The harness intercepts external calls.
