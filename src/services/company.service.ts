import { api } from "@/config/api";

import {
  protectedRequest,
} from "@/features/auth/session";

import {
  ApiError,
} from "@/lib/ims-http";

import {
  createCompanySchema,
  companyListSchema,
} from "@/types/company.types";

export const companyPath = () => api.companies;

export { companyListSchema };

// ALLOWED REQUEST FIELDS

const fields = [
  "company_name",
  "company_code",
  "legal_name",
  "email",
  "phone",
  "gst_number",
  "pan_number",
  "address",
  "city",
  "state",
  "pincode",
  "country",
] as const;

// PREPARE FORM DATA

export function companyFormData(
  source: FormData
): FormData {

  const body = new FormData();

  for (const key of fields) {

    const value = source.get(key);

    if (
      typeof value !== "string" ||
      !value.trim()
    ) {
      continue;
    }

    const trimmed = value.trim();

    body.append(
      key,

      [
        "company_code",
        "gst_number",
        "pan_number",
      ].includes(key)
        ? trimmed.toUpperCase()
        : key === "email"
          ? trimmed.toLowerCase()
          : trimmed
    );
  }

  // DEFAULT COUNTRY

  if (!body.has("country")) {
    body.set("country", "India");
  }

  // REQUIRED FIELD VALIDATION

  const required = [
    "company_name",
    "company_code",
    "city",
    "state",
    "pincode",
  ];

  for (const key of required) {
    if (!body.has(key)) {
      throw new ApiError(
        "Required field missing: " + key,
        400
      );
    }
  }

  // PINCODE VALIDATION

  const pin = String(body.get("pincode"));

  if (
    pin.length > 10 ||
    (
      body.get("country") === "India" &&
      !/^[1-9][0-9]{5}$/.test(pin)
    )
  ) {
    throw new ApiError(
      "Enter a valid pincode (6 digits for India, not starting with zero).",
      400
    );
  }

  // LOGO VALIDATION

  const logo = source.get("logo");

  if (
    logo instanceof File &&
    logo.size > 0
  ) {

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(logo.type)) {
      throw new ApiError(
        "Only JPG, PNG and WEBP images are allowed.",
        400
      );
    }

    if (logo.size > 2 * 1024 * 1024) {
      throw new ApiError(
        "Logo size cannot exceed 2MB.",
        400
      );
    }

    body.append("logo", logo);
  }

  return body;
}

// CREATE COMPANY

export async function createCompany(
  source: FormData
) {

  const response = await protectedRequest(
    companyPath(),
    {
      method: "POST",

      data: companyFormData(source),
    }
  );

  const parsed =
    createCompanySchema.safeParse(response);

  if (!parsed.success) {
    throw new ApiError(
      "Unexpected create response. Refresh the company list before retrying."
    );
  }

  return parsed.data;
}