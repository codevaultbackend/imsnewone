import { pdfFile } from "./documents";
import { routes } from "./api";
import { protectedRequest } from "../auth/session";
import { type Doc, names, dateLabel, money, total, pretty } from "./model";
export async function download(d: Doc) {
  if (d.kind === "SO" && !d.draft)
    return pdfFile("sales/sales-orders/" + d.id + "/pdf", d.number);
  const file = d.number.replace(/[^\w-]/g, "_") + ".pdf";
  if (!d.draft && routes.pdf) {
    const blob = await protectedRequest(
      routes.pdf.replace("{id}", encodeURIComponent(d.id)),
      { responseType: "blob" },
    );
    if (!(blob instanceof Blob) || (await blob.slice(0, 5).text()) !== "%PDF-")
      throw Error("Invalid PDF response.");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return;
  }
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF(),
    canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext("2d")!;
  let y = 0;
  function start() {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1240, 1754);
    ctx.fillStyle = "#0956a3";
    ctx.font = "bold 44px sans-serif";
    ctx.fillText("IMS   /   " + names[d.kind], 75, 105);
    ctx.font = "26px sans-serif";
    ctx.fillText(
      d.draft
        ? "DRAFT · For internal review"
        : "Dashboard summary · For internal review",
      75,
      160,
    );
    ctx.fillStyle = "#141414";
    y = 250;
  }
  function flush() {
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 210, 297);
  }
  function row(s: string) {
    let line = "";
    for (const ch of s + "\n") {
      if (ctx.measureText(line + ch).width > 1080 || ch === "\n") {
        if (y > 1650) {
          flush();
          pdf.addPage();
          start();
        }
        ctx.fillText(line, 75, y);
        y += 44;
        line = "";
      }
      if (ch !== "\n") line += ch;
    }
  }
  start();
  const c = d.customer;
  for (const v of [
    d.number + "    /    " + dateLabel(d.date) + "    /    " + pretty(d.status),
    d.so && "Sales order " + d.so,
    c.name,
    c.address,
    [c.contact, c.email, c.phone, c.gst].filter(Boolean).join("   "),
    d.po && "PO " + d.po,
    d.eway && "E-way bill " + d.eway,
  ])
    if (v) row(v);
  y += 32;
  d.lines.forEach((l, i) => {
    row(i + 1 + ". " + l.name);
    row(
      "     " +
        l.qty +
        " × " +
        money(l.rate) +
        "  +  " +
        l.tax +
        "% GST     " +
        money(total([l])),
    );
  });
  y += 32;
  row("Total    " + money(d.value));
  row(d.note);
  flush();
  pdf.save(file);
}
