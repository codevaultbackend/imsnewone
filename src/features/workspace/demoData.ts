export type Fields = Record<string, string>;
export type Company = {
  id: string;
  name: string;
  code: string;
  legal: string;
  email: string;
  phone: string;
  gst: string;
  pan: string;
  address: string;
  city: string;
  state: string;
  pin: string;
  country: string;
  logo: string;
};
export type Person = {
  id: string;
  company: string;
  store: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  joined: string;
  permissions: string[];
};
export type Item = {
  name: string;
  code: string;
  category: string;
  hsn: string;
  unit: string;
  qty: number;
  rate: number;
  min: number;
  age: number;
};
export type Order = {
  id: string;
  rfq: string;
  grn: string;
  invoice: string;
  supplier: string;
  code: string;
  date: string;
  items: Item[];
  status: string;
  reason?: string;
  invoiceDate?: string;
};
export type Store = {
  id: string;
  company: string;
  name: string;
  code: string;
  city: string;
  state: string;
  pin: string;
  address: string;
  type: string;
  gst: string;
  email: string;
  phone: string;
  stock: Item[];
  orders: Order[];
  sales: {
    id: string;
    date: string;
    customer: string;
    amount: number;
    qty: number;
    status: string;
  }[];
  active: boolean;
};
export type DB = {
  companies: Company[];
  stores: Store[];
  people: Person[];
  events: { company: string; title: string; description: string }[];
  dark: boolean;
  admin: string;
};
export const roles = ["Inventory", "Purchase", "Sales"];
export const money = (v: number) =>
  "₹" + v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const dateLabel = (v: string) =>
  new Date(v + "T00:00:00").toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
export const csv = (file: string, rows: (string | number)[][]) => {
  const text = rows
    .map((row) =>
      row
        .map((v) => {
          const t = String(v);
          return (
            '"' +
            (/^\s*[=+@-]/.test(t) ? "'" : "") +
            t.replaceAll('"', '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8;" }),
  );
  a.download = file + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
export const total = (items: Item[]) =>
  items.reduce((s, i) => s + i.qty * i.rate, 0);
export const orderValue = (o: Order) => Math.round(total(o.items) * 118) / 100;
export const stockState = (i: Item) =>
  !i.qty ? "Out of Stock" : i.qty <= i.min ? "Low Stock" : "In Stock";
export const purchases = (s: Store) =>
  s.orders.filter((o) => o.status === "Converted");
export const salesValue = (s: Store) =>
  s.sales
    .filter((x) => x.status === "Completed")
    .reduce((a, b) => a + b.amount, 0);
export const purchaseValue = (s: Store) =>
  purchases(s).reduce((a, b) => a + orderValue(b), 0);
export const incoming = (s: Store) =>
  s.orders
    .filter((o) => ["Converted", "Approved"].includes(o.status))
    .reduce((a, o) => a + o.items.reduce((s, i) => s + i.qty, 0), 0);
export const outgoing = (s: Store) =>
  s.sales
    .filter((x) => x.status === "Completed")
    .reduce((a, x) => a + x.qty, 0);
export const count = (store: Store) =>
  store.stock.reduce((s, i) => s + i.qty, 0);
export function approve(s: Store, o: Order) {
  if (o.status !== "GRN pending") return;
  o.status = "Approved";
  for (const item of o.items) {
    const found = s.stock.find(
      (i) => i.code === item.code && i.unit === item.unit,
    );
    if (found) {
      found.rate =
        (found.qty * found.rate + item.qty * item.rate) /
        (found.qty + item.qty);
      found.qty += item.qty;
      found.age = 0;
    } else s.stock.push({ ...item, age: 0 });
  }
}
export function seed(): DB {
  const companies = ["Construct Ability", "Merxenta"].map((name, i) => ({
    id: String(i + 1),
    name,
    legal: name + " Pvt Ltd",
    code: i ? "MER-001" : "CA-001",
    email: i ? "office@merxenta.example" : "team@construct.example",
    phone: i ? "9876543210" : "9876501234",
    gst: i ? "06AAECM6721H1ZN" : "09AAECB6490N1Z2",
    pan: i ? "AAECM6721H" : "AAECB6490N",
    address: i ? "Sector 32" : "Sector 44",
    city: "Gurugram",
    state: "Haryana",
    pin: i ? "122003" : "122001",
    country: "India",
    logo: i ? "/merxenta.png" : "",
  }));
  const stores: Store[] = [],
    people: Person[] = [];
  const products = [
    "Copper Cable 2.5 Sqmm",
    "Safety Helmet",
    "MCB 32A",
    "Ergonomic Office Chair",
    "LED Panel 24W",
    "Industrial Gloves",
    "Network Switch",
    "Desk Lamp",
    "Power Drill",
    "Safety Harness",
    "Cable Tie Pack",
    "Steel Cabinet",
  ];
  const suppliers = [
    "ABC Electricals",
    "Apex Safety Co.",
    "Northline Systems",
    "Office Works",
  ];
  for (const c of companies) {
    const cities =
      c.id === "1"
        ? [
            "Gurugram",
            "Mumbai",
            "Kolkata",
            "Patna",
            "Ahmedabad",
            "Bengaluru",
            "Hyderabad",
          ]
        : ["New Delhi", "Pune", "Jaipur"];
    cities.forEach((city, i) => {
      const id = String(stores.length + 1),
        n = Number(id);
      const stock = products.map((name, k) => ({
        name,
        code:
          [
            "CBL",
            "SH",
            "MCB",
            "CHR",
            "LED",
            "GLV",
            "NS",
            "LMP",
            "DRL",
            "HRN",
            "CT",
            "CAB",
          ][k] + "-001",
        category: [
          "Electrical",
          "Safety",
          "Electrical",
          "Furniture",
          "Lighting",
          "Safety",
          "Electronics",
          "Lighting",
          "Tools",
          "Safety",
          "Electrical",
          "Furniture",
        ][k],
        hsn: [
          "8544",
          "6506",
          "8536",
          "9401",
          "9405",
          "6116",
          "8517",
          "9405",
          "8467",
          "6307",
          "3926",
          "9403",
        ][k],
        unit: k === 0 ? "MTR" : "PCS",
        qty:
          (k + n) % 11 === 0
            ? 0
            : (k + n) % 5 === 0
              ? 6
              : 20 + ((k * 23 + n * 29) % 90),
        rate: [85, 350, 220, 4100, 680, 120, 3200, 900, 2850, 1100, 90, 6500][
          k
        ],
        min: 10,
        age: 2 + ((k * 13 + n) % 62),
      }));
      const orders = [
        "RFQ pending",
        "GRN pending",
        "Approved",
        "Converted",
        "RFQ approved",
        "Converted",
        "Converted",
        "Converted",
        "Converted",
        "Converted",
        "RFQ pending",
        "GRN pending",
        "Converted",
        "Converted",
        "Converted",
        "Converted",
      ].map((status, k) => {
        const no = 1000 + n * 20 - k,
          v = k % 4;
        return {
          id: id + "-" + k,
          rfq: "RFQ-" + no,
          grn: "GRN-" + no,
          invoice: "INV-2026-" + no,
          date:
            "2026-12-" + String(28 - k - Math.floor(k / 2)).padStart(2, "0"),
          supplier: suppliers[v],
          code: "VND-00" + (v + 1),
          items: [0, 1, 2]
            .slice(0, 2 + (k % 2))
            .map((_, j) => ({
              ...stock[(v + j * 4) % 12],
              qty: (k + j + 2) * 2,
            })),
          status,
        };
      });
      const sales = Array.from({ length: 10 }, (_, k) => ({
        id: "SO-" + (2000 + n * 10 - k),
        customer: [
          "Vista Projects",
          "Arden Infra",
          "Orbit Design",
          "Metro Builders",
        ][k % 4],
        date: "2026-12-" + String(28 - k * 3).padStart(2, "0"),
        amount: 8500 + (((k + 1) * n * 3829) % 40250),
        qty: 10 + (((k + 1) * n * 13) % 55),
        status: k % 4 ? "Completed" : "Pending",
      }));
      stores.push({
        id,
        company: c.id,
        name: city + " Branch",
        city,
        state: [
          "Haryana",
          "Maharashtra",
          "West Bengal",
          "Bihar",
          "Gujarat",
          "Karnataka",
          "Telangana",
          "Delhi",
          "Maharashtra",
          "Rajasthan",
        ][n - 1],
        code: "STR-" + id.padStart(3, "0"),
        type: i ? "Retail" : "Warehouse",
        pin: [
          "122001",
          "400001",
          "700001",
          "800001",
          "380001",
          "560001",
          "500001",
          "110001",
          "411001",
          "302001",
        ][n - 1],
        address: "Industrial Area, Phase " + (i + 1),
        email: city.toLowerCase().replaceAll(" ", "") + "@example.com",
        phone: "98765432" + id.padStart(2, "0"),
        gst: c.gst,
        stock,
        orders,
        sales,
        active: true,
      });
      for (let j = 0; j < 2; j++) {
        const m = people.length,
          name = [
            "Aarav Mehta",
            "Neha Sharma",
            "Rohan Singh",
            "Ishita Rao",
            "Kabir Shah",
            "Ananya Verma",
            "Aditya Kapoor",
            "Priya Nair",
            "Nikhil Jain",
            "Kavya Das",
            "Vikram Joshi",
            "Diya Patel",
            "Arjun Gill",
            "Ira Roy",
            "Veer Kumar",
            "Ayesha Khan",
            "Kiran Paul",
            "Dev Arora",
            "Samaira Sen",
            "Rahul Gupta",
          ][m];
        people.push({
          id: String(m + 1),
          company: c.id,
          store: id,
          name,
          code: "EMP-" + String(m + 1).padStart(3, "0"),
          phone: "987654" + String(3210 + m),
          email: name.replace(" ", ".").toLowerCase() + "@example.com",
          designation: j ? "Executive" : "Manager",
          department: roles[m % 3],
          joined: "2026-12-03",
          permissions: m % 4 ? [roles[m % 3]] : [...roles],
        });
      }
    });
  }
  return {
    companies,
    stores,
    people,
    events: [],
    dark: false,
    admin: "Gustavo Xavier",
  };
}
