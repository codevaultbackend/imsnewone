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
- For a quotation, leave Directly Convert to Sales Order unchecked and set Valid Till. For a new direct order, check that box before adding products. Review the document type before submission. Converting an existing quotation requires a separate API.
- Choose Create PL, enter packing instructions, then Review and save the approval draft. From an approved PL choose View then Create DC. From DC choose View then Create Invoice. Fill E-way bill records an existing 12-digit number. Create Return uses an invoice and validates returned quantities.
- A document number opens its details. Download produces a PDF. Dashboard-only PDFs contain the supplied summary. Draft PDFs are labelled for internal review.

## Integration boundaries

Requests use the authenticated bearer session and the configured API origin under /sql/v3/. The example points to production. Use staging for write tests.

| Method and path | Behavior |
| --- | --- |
| GET sales/dashboard-user-sales | Employees use the assigned store with no ID parameters. Super admins select a company or store with one scope ID. Responses are checked against that scope. |
| POST sales/clients-create | Creates a customer for the employee. Sends company name, contact, phone, email, address, GST number and optional PO. Uses the returned client ID and branch. The method was inferred from the supplied creation example. |
| POST sales/qt-gen | Creates a quotation or direct sales order for the employee. Sends the client, stock IDs, quantities, optional prices, selected mode and relevant fields. GST comes from the backend. |

The customer dashboard uses server search and paging (five customers per page). Aggregate views can load multiple pages of up to 100 customers each before filtering by status and date. The server supplies counts and customer totals. A null returns count displays N/A. The dashboard supplies nested sales orders, but no quotation history or line-level packing details.

Sales employees use sales/items with a branch-scoped bearer session. The form checks the stock ID against the returned product list. The backend must check stock, permissions and tax. A missing rate or GST can defer the final value to submission. If a write has an uncertain outcome, check the backend before retrying.

Super admins can approve or reject server packing lists when the matching response flag is true. The browser keeps session copies of submitted records. New packing list drafts, delivery challans, invoices, E-way entries and returns remain local drafts by default. Drafts are scoped to the tab, user, company and branch and can disappear on logout or closing the tab. These actions do not post stock, issue tax documents, contact government services or notify other users. A draft PDF is for internal review only.

## Server records

Sales Order opens the employee sales/sales-orders register. Packing List opens sales/packing-lists. Inventory employees can also open the list from Inventory. Use Workflow & drafts to access the earlier working set. PL creation reads the packing form and prepares a draft. A server submission schema is still needed. Review of drafts has no effect on server approvals.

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
