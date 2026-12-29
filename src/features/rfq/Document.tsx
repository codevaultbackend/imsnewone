import { date, type Detail } from "./model";
import s from "./rfq.module.css";
type Printable = Pick<
  Detail,
  | "rfqNumber"
  | "items"
  | "rfqDate"
  | "requiredBy"
  | "deliveryAddress"
  | "companyName"
  | "supplierName"
  | "billingAddress"
  | "supplierGstin"
  | "remarks"
  | "referenceNumber"
> &
  Partial<Pick<Detail, "approvalStatus" | "rejectionReason">>;
export default function Document({ data: r }: { data: Printable }) {
  return (
    <article className={s.paper}>
      <h2 className={s.title}>Request for quotation · {r.rfqNumber}</h2>
      <p>
        {r.companyName} · {date(r.rfqDate)} · Required by {date(r.requiredBy)}
      </p>
      {r.approvalStatus && (
        <p>
          Approval · {r.approvalStatus} {r.rejectionReason}
        </p>
      )}
      <p>Deliver to {r.deliveryAddress}</p>
      {r.supplierName && (
        <p>
          Supplier ·{" "}
          {[r.supplierName, r.billingAddress, r.supplierGstin, r.remarks]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {r.referenceNumber && <p>Reference · {r.referenceNumber}</p>}
      <table>
        <thead>
          <tr>
            <th>Code</th>
            <th>Item and specification</th>
            <th>Quantity</th>
          </tr>
        </thead>
        <tbody>
          {r.items.map((x) => (
            <tr key={x.itemId}>
              <td>{x.itemCode}</td>
              <td>{x.materialDescription}</td>
              <td>
                {x.quantity} {x.uom}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}
