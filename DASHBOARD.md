# IMS dashboard
Use Node 24. The complete project has its own dependency lock. Run npm ci, copy .env.ims.example to .env.local, then npm run dev. Set NEXT_PUBLIC_IMS_API_URL to the API origin only in your hosting environment before building. Keep /sql/v3/ in src/config/api.ts. Never put tokens or secrets in public environment variables.

For an existing IMS V3 frontend with the same auth/session, workspace styles and Data components, merge the patch from its root. Preserve local changes. Run npm install recharts@3.11.3 and npm run check. The optional route in src/config/api.ts is the only config addition. If your file already has custom endpoints, merge that field manually.

Sign in as super_admin, choose View Company, then View on a store. The sidebar switches between Dashboard, Store Overview and Employee Management. Store and company search are scoped to their own directories. The cards and charts always summarize the entire selected company or store. Refresh reloads stores. INACTIVE companies cannot add stores. A full reload requires signing in again with this project's in-memory session.

## Current V3 integration
The existing protectedRequest client supplies the bearer token. The app reads companies, GET companies/:id/stores, POST companies/:id/stores and GET stores/:id/employees. The dashboard fetches employees only for the selected store. The existing management screens handle employee changes. The dashboard does not submit sales or purchase orders. The separate employee draft screens are unchanged.

## Optional inventory reporting
The supplied V3 guide has no transaction reporting endpoint. The default analytics path is empty. Company charts show store distribution and status, and store charts show access and employee status. These summaries remain available on reporting failure. Preview images in the previews folder use synthetic browser test data only.

To enable the inventory layout, implement or map an authenticated GET endpoint under the V3 prefix and set api.analytics to its relative path without a leading slash. Rebuild. Accept companyId and period (daily, weekly, monthly). An optional storeId limits the report to a single branch. The backend must authorize the requesting user and company/store relationship. Return the exact requested scope and aggregate the entire period server-side. Use INR for inventory value, item counts for stock and movement, order counts for purchase and sales, ISO timestamps for events, newest first. Return up to 31 ordered movement buckets. The schema and validation are in analytics.ts. An example company response follows. For a store request, echo its numeric storeId and include only its data.

```json
{"companyId":1,"storeId":null,"period":"weekly","inventoryValue":5000,
 "purchase":{"pending":2,"completed":6,"returns":1},
 "sales":{"pending":1,"completed":5,"returns":0},
 "movement":[{"label":"Week 1","incoming":80,"outgoing":25}],
 "stock":{"available":20,"low":4,"out":2},
 "stores":[{"id":3,"quantity":55,"purchase":6,"sale":5,"incoming":80,"outgoing":25}],
 "activities":[{"title":"Stock received","detail":"Store 3","at":"2026-12-28T10:00:00Z"}]}
```

Browser tests used simulated responses. Before deploying, check a real admin login, CORS, store creation in staging and the API permissions. No live backend or deployment was modified.
