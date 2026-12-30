# IMS Sales

This full frontend is based on the saved IMS Purchase workspace from 29 December. It includes the existing auth, dashboard, inventory and procurement code. Keep your local changes in version control and merge if your local copy has changed since that archive.

## Run in Windows PowerShell

Use Node 24 and open the extracted directory containing package.json.

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.ims.example .env.local }
npm ci
npm run dev
```

Open http://localhost:3000/login and sign in. The example environment points to the existing backend. For QA, set the API origin to staging before starting Next. The session token is held in memory. Reloading the browser may require another login.

- Employees with Sales permission open Sales from the sidebar at /workspace/user/sales.
- Super admins open View Company then Sales at /workspace/super-admin/{companyId}/sales. A selected store is passed through ?store={branchId}.
- Use the Sales submenu for All SO, Packing List, Delivery Challan and Invoice. In compact mode use Sales menu. Reports remains the existing workspace link.
- Click the customer name or Action required to reach the two client lists. The chevron expands the customer's orders. The order number in a client list opens its PL, DC and invoice tabs. View Details shows the order summary.
- Create Sale opens Client Intake. Select an existing client or use New Client. Submitting New Client creates a real record immediately, even if you later cancel the order.
- For a quotation, leave Directly Convert to Sales Order unchecked and set Valid Till. For a new direct order, check that box before adding products. Review the document type before submission. Approval uses PUT sales/approve/{id}.
- For existing server quotations in the working list use Approve quotation. The server creates the sales order. Open Sales Order, select a pending order and confirm it before packing.
- Server records shows API data. Workflow & drafts is a separate working set. Use Documents on a server order for PL, DC and invoice detail tabs. The Invoice page also offers an order selector.
- Approve only from the admin server queue. Approval automatically generates the delivery challan on the backend. Rejection requires a reason. A draft review only changes that draft.
- Consult IMS-QA.md for the current API map, draft limits and test results.

## Backend handoff

The following optional contract is a frontend proposal. Confirm it with the backend team before enabling writes. The adapter is src/features/sales/api.ts. Supply V3-relative routes in .env.local and rebuild. Use the existing protectedRequest for authentication.

| Setting | Expected contract |
| --- | --- |
| NEXT_PUBLIC_SALES_DOCUMENTS | GET with the same scope parameters, returning the complete authorized ledger with clients and records |
| NEXT_PUBLIC_SALES_SAVE | POST with changed clients and records, returning the resulting authorized ledger |
| NEXT_PUBLIC_SALES_PDF | GET path template containing {id} for a server document PDF |

Configure both ledger routes together. The Zod schemas in src/features/sales/model.ts define the payload shape. If the backend uses separate REST routes or other payloads, map those in the adapter. Persisted records should return draft=false and stable identifiers. Always enforce authorization, branch ownership, transitions, uniqueness, idempotency, remaining quantities, server totals and document numbering on the server. Server-generated PDFs should use the official document data. No downstream ledger routes or private credentials are configured.

## QA

See IMS-QA.md for the release checks and outstanding verification. Shared tokens live in src/app/theme.css, frame styles in src/app/workspace.css and sales styles in src/features/sales/sales.css.
