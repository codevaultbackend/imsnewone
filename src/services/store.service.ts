import { api } from "@/config/api";

import {
  storePath,
  save,
  values,
  id,
} from "@/features/workspace/management";

import { ApiError } from "@/lib/ims-http";

export { storePath };

// STORE OVERVIEW API PATH

export const storeOverviewPath = (
  companyId: number,
  page: number,
  search: string
) => {

  const params = new URLSearchParams({
    page: String(page),
    limit: "10",
    search,
  });

  return [
    api.companies,
    id.parse(companyId),
    "store-overview",
  ].join("/") + "?" + params.toString();
};

// CREATE STORE

export async function createStore(
  companyId: number,
  form: HTMLFormElement
) {

  const raw = values(form);

  const required = [
    "name",
    "code",
    "location",
    "state",
    "type",
  ];

  for (const key of required) {
    if (!raw[key]) {
      throw new ApiError(
        "Required field missing: " + key,
        400
      );
    }
  }

  return save(
    storePath(companyId),
    "POST",
    {
      ...raw,

      code: raw.code.toUpperCase(),
    }
  );
}