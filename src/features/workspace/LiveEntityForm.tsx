"use client";

import {
  useRef,
  useState,
} from "react";

import {
  ArrowLeft,
  Building2,
  Check,
  X,
} from "lucide-react";

type Field = [
  name: string,
  label: string,
  required?: boolean,
  type?: string
];

const companyGroups: [string, Field[]][] = [

  [
    "Company Information",
    [
      ["company_name", "Company Name", true],
      ["company_code", "Company Code", true],
      ["legal_name", "Legal Name"],
      ["logo", "Upload Logo", false, "file"],
    ],
  ],

  [
    "Contact Information",
    [
      ["email", "Email Address", false, "email"],
      ["phone", "Phone Number", false, "tel"],
    ],
  ],

  [
    "Registration Details",
    [
      ["gst_number", "GST Number"],
      ["pan_number", "PAN Number"],
    ],
  ],

  [
    "Registered Address",
    [
      ["address", "Address"],
      ["city", "City", true],
      ["state", "State", true],
      ["pincode", "Pincode", true],
      ["country", "Country"],
    ],
  ],
];

const storeGroups: [string, Field[]][] = [

  [
    "Store Information",
    [
      ["name", "Store Name", true],
      ["code", "Store Code", true],
      ["state", "State", true],
      ["city", "City"],
      ["pincode", "Pin Code"],
      ["address", "Full Address"],
      ["location", "Location", true],
      ["type", "Type", true],
      ["gst_number", "GST Number"],
    ],
  ],

  [
    "Contact Information",
    [
      ["contact_number", "Phone Number", false, "tel"],
      ["email", "Email Address", false, "email"],
    ],
  ],
];

export default function LiveEntityForm({
  company,
  back,
  submit,
}: {
  company: boolean;
  back: () => void;
  submit: (
    form: HTMLFormElement
  ) => Promise<void>;
}) {

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const lock = useRef(false);

  const title = company
    ? "Company"
    : "Store";

  return (

    <form
      className="entity"
      onSubmit={async (event) => {

        event.preventDefault();

        if (lock.current) return;

        lock.current = true;

        setBusy(true);

        setError("");

        try {

          await submit(event.currentTarget);

        } catch (err) {

          setError(
            err instanceof Error
              ? err.message
              : "Could not save."
          );

        } finally {

          lock.current = false;

          setBusy(false);
        }
      }}
    >

      <h1>Add New {title}</h1>

      {(company
        ? companyGroups
        : storeGroups
      ).map(([section, fields]) => (

        <section
          className="box"
          key={section}
        >

          <h2>
            <i>
              <Building2 />
            </i>

            {section}
          </h2>

          <div
            className={
              "formgrid " +
              (
                section === "Registered Address"
                  ? "addressGrid"
                  : ""
              )
            }
          >

            {fields.map(
              ([name, label, required, type]) => (

                <label key={name}>

                  {label}

                  {required && <em>*</em>}

                  {name === "type" ? (

                    <select
                      name={name}
                      required
                      disabled={busy}
                      defaultValue="WAREHOUSE"
                    >

                      <option value="WAREHOUSE">
                        Warehouse
                      </option>

                      <option value="HEAD_OFFICE">
                        Head Office
                      </option>

                      <option value="RETAIL">
                        Retail
                      </option>

                      <option value="FRANCHISE">
                        Franchise
                      </option>

                    </select>

                  ) : (

                    <input
                      name={name}

                      type={type || "text"}

                      required={required}

                      disabled={busy}

                      defaultValue={
                        name === "country"
                          ? "India"
                          : undefined
                      }

                      placeholder={
                        type === "file"
                          ? undefined
                          : "Enter " + label.toLowerCase()
                      }

                      accept={
                        type === "file"
                          ? "image/jpeg,image/png,image/webp"
                          : undefined
                      }

                      maxLength={
                        name === "pincode"
                          ? 10
                          : name === "phone" ||
                            name === "contact_number"
                            ? 20
                            : undefined
                      }
                    />

                  )}

                </label>

              )
            )}

          </div>

        </section>

      ))}

      {error && (
        <p role="alert">
          {error}
        </p>
      )}

      <div className="between">

        <button
          type="button"
          className="btn2"
          disabled={busy}
          onClick={back}
        >
          <ArrowLeft />

          Back to {company ? "Companies" : "Stores"}
        </button>

        <div className="row">

          <button
            type="button"
            className="btn2"
            disabled={busy}
            onClick={back}
          >
            <X />

            Cancel
          </button>

          <button
            className="primary"
            disabled={busy}
          >

            <Check />

            {busy
              ? "Creating…"
              : "Create " + title}

          </button>

        </div>

      </div>

    </form>

  );
}