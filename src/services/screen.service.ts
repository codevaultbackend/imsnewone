import { z } from "zod";

import { api } from "@/config/api";

import { protectedRequest } from "@/features/auth/session";

import {
  id,
  storePath,
} from "@/features/workspace/management";

import { ApiError } from "@/lib/ims-http";

type Params = Record<string, string | number>;

// QUERY PARAMETERS

function query(params: Params) {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (String(value).trim()) {
      search.set(key, String(value).trim());
    }
  }

  return search.size ? "?" + search : "";
}

// COMPANY DASHBOARD

export const dashboardPath = (
  companyId: number,
  period: string,
  uom: string,
) =>
  [
    api.companies,
    id.parse(companyId),
    "dashboard",
  ].join("/") +
  query({ period, uom });

// STORE LEVEL SCREEN ROUTES

export const tabPath = (
  companyId: number,
  branchId: number,

  tab:
    | "overview"
    | "inventory"
    | "rfqs"
    | "grns"
    | "purchases",

  params: Params = {},
) =>
  storePath(companyId) +
  "/" +
  id.parse(branchId) +
  "/" +
  tab +
  query(params);

// RFQ / GRN RECORD ROUTES

const uuid = z.string().uuid();

export const recordPath = (
  kind: "rfq" | "grn",
  recordId: string,
) =>
  "/api/" +
  kind +
  "/" +
  uuid.parse(recordId);

// APPROVE OR REJECT RFQ / GRN

export function review(
  kind: "rfq" | "grn",
  recordId: string,
  action: "approve" | "reject",
  rejectionReason = "",
) {
  return protectedRequest(
    recordPath(kind, recordId) + "/" + action,
    {
      method: "PATCH",

      data:
        action === "reject"
          ? { rejectionReason }
          : {},
    },
  );
}

// CONVERT GRN TO PURCHASE

export function convertPurchase(
  recordId: string,
  invoiceDate: string,
  supplierCode: string,
) {
  return protectedRequest(
    recordPath("grn", recordId) + "/convert-purchase",
    {
      method: "PATCH",

      data: {
        invoiceDate,

        ...(supplierCode.trim()
          ? {
              supplierCode: supplierCode
                .trim()
                .toUpperCase(),
            }
          : {}),
      },
    },
  );
}

// PURCHASE INVOICE DETAILS

export const invoicePath = (
  companyId: number,
  branchId: number,
  grnId: string,
) =>
  tabPath(companyId, branchId, "purchases") +
  "/invoices/" +
  uuid.parse(grnId);

// PROTECTED FILE DOWNLOAD

export async function download(
  path: string,
  fileName: string,
) {
  const result = await protectedRequest(path, {
    responseType: "blob",
  });

  if (!(result instanceof Blob) || !result.size) {
    throw new ApiError("File unavailable.");
  }

  const url = URL.createObjectURL(result);

  const anchor = document.createElement("a");

  anchor.href = url;

  anchor.download =
    fileName.replace(/[^a-zA-Z0-9._-]/g, "_") ||
    "download";

  document.body.appendChild(anchor);

  anchor.click();

  anchor.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

// DOWNLOAD GRN INVOICE

export const invoiceDownload = (
  grnId: string,
  fileName: string,
) =>
  download(
    recordPath("grn", grnId) + "/invoice",
    fileName,
  );

// EXPORT PURCHASE RECORDS

export const purchaseExport = (
  companyId: number,
  branchId: number,
  params: Params,
) =>
  download(
    tabPath(companyId, branchId, "purchases") +
      "/export" +
      query(params),

    "purchases.csv",
  );