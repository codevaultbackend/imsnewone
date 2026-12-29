import { protectedRequest } from "@/features/auth/session";
import { storePath } from "@/services/store.service";
import { tabPath } from "@/services/screen.service";
import { storeListSchema } from "@/types/store.types";
import {
  rfqSchema,
  grnSchema,
} from "@/types/screen.types";

// ==========================================
// APPROVAL ROW TYPE
// ==========================================

export type ApprovalRow = {
  id: string;
  kind: "rfq" | "grn";

  branchId: number;
  storeName: string;

  number: string;
  createdOn?: string | null;

  items: number;
  quantity: string;

  supplier?: string | null;
  status: string;

  canApprove: boolean;
  canReject: boolean;
  canConvertPurchase: boolean;
  canDownload: boolean;

  invoiceNumber?: string | null;
  fileName?: string | null;
};

// ==========================================
// GET COMPANY-WISE APPROVALS
// ==========================================

export async function getApprovals(
  companyId: number,
  signal: AbortSignal,
): Promise<ApprovalRow[]> {

  // Fetch all stores belonging to selected company.

  const { stores } = storeListSchema.parse(
    await protectedRequest(
      storePath(companyId),
      { signal },
    ),
  );

  if (
    stores.some(
      (store) => store.company_id !== companyId,
    )
  ) {
    throw new Error(
      "Unexpected company response.",
    );
  }

  // ========================================
  // GET SINGLE STORE RFQ AND GRN RECORDS
  // ========================================

  async function loadStore(
    branchId: number,
    storeName: string,
  ) {
    const rows: ApprovalRow[] = [];

    for (const kind of ["rfq", "grn"] as const) {

      let totalPages = 1;

      for (
        let page = 1;
        page <= totalPages;
        page++
      ) {
        signal.throwIfAborted();

        const raw = await protectedRequest(
          tabPath(
            companyId,
            branchId,
            kind === "rfq" ? "rfqs" : "grns",
            {
              page,
              limit: 100,
            },
          ),
          { signal },
        );

        const result =
          kind === "rfq"
            ? rfqSchema.parse(raw)
            : grnSchema.parse(raw);

        const data = result.data;

        // Validate company and store mapping.

        if (
          data.company.id !== companyId ||
          data.store.branchId !== branchId
        ) {
          throw new Error(
            "Unexpected store response.",
          );
        }

        if (
          data.pagination.page !== page ||
          !Number.isSafeInteger(
            data.pagination.totalPages,
          ) ||
          data.pagination.totalPages < 0
        ) {
          throw new Error(
            "Unexpected pagination response.",
          );
        }

        totalPages =
          data.pagination.totalPages;

        const records =
          "rfqs" in data
            ? data.rfqs
            : data.grns;

        for (const record of records) {

          const grn =
            "grnNumber" in record
              ? record
              : null;

          const canConvertPurchase =
            grn?.actions.canConvertToPurchase === true;

          rows.push({
            id: record.id,

            kind,

            branchId,

            storeName,

            number:
              "grnNumber" in record
                ? record.grnNumber
                : record.rfqNumber,

            createdOn: record.createdOn,

            items: record.items,

            quantity:
              record.totalQuantityDisplay,

            supplier: record.supplierName,

            status: canConvertPurchase
              ? "Action Due"
              : record.status,

            canApprove:
              record.actions.canApprove === true,

            canReject:
              record.actions.canReject === true,

            canConvertPurchase,

            canDownload:
              grn?.actions.canDownload === true,

            invoiceNumber:
              grn?.invoiceNumber,

            fileName:
              grn?.invoiceFile?.fileName,
          });
        }
      }
    }

    return rows;
  }

  // ========================================
  // LOAD ALL COMPANY STORES
  // ========================================

  const all: ApprovalRow[] = [];

  // Three stores at a time to avoid excessive
  // simultaneous backend requests.

  for (let i = 0; i < stores.length; i += 3) {

    const batch = await Promise.all(
      stores
        .slice(i, i + 3)
        .map((store) =>
          loadStore(
            store.id,
            store.name,
          ),
        ),
    );

    all.push(...batch.flat());
  }

  // Remove duplicate records and sort latest first.

  return [
    ...new Map(
      all.map((row) => [
        row.kind + ":" + row.id,
        row,
      ]),
    ).values(),
  ].sort((a, b) =>
    (b.createdOn || "").localeCompare(
      a.createdOn || "",
    ),
  );
}