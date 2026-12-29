import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseSummary,
  storeStats,
  teamStats,
} from "@/features/workspace/analytics";

test("store buckets preserve totals, unknowns and inactive stores", () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    company_id: 3,
    name: "Example",
    code: String(i),
    state: String(i),
    status: ["ACTIVE", "INACTIVE", "UNKNOWN"][i % 3],
  }));
  const { plot, slices } = storeStats(rows, "state");
  assert.equal(plot.length, 6);
  assert.equal(
    plot.reduce((sum, x) => sum + x.incoming + x.outgoing, 0),
    12,
  );
  assert.deepEqual(
    slices.map((s) => s.value),
    [4, 4, 4],
  );
  assert.deepEqual(storeStats([], "type").plot, []);
});
test("permissions count active employees only", () => {
  const person = {
    id: 1,
    name: "Example",
    email: "a@example.test",
    branch_id: 1,
    permissions: { sales: true, purchase: false, inventory: true },
    is_active: true,
  };
  const result = teamStats([person, { ...person, id: 2, is_active: false }]);
  assert.deepEqual(
    result.plot.map((x) => x.incoming),
    [1, 0, 1],
  );
  assert.deepEqual(
    result.slices.map((x) => x.value),
    [1, 1],
  );
});
test("report scope and quantities are validated", () => {
  const order = { pending: 0, completed: 0, returns: 0 };
  const raw = {
    companyId: 1,
    storeId: 2,
    period: "weekly",
    inventoryValue: 0,
    purchase: order,
    sales: order,
    movement: [],
    stock: { available: 0, low: 0, out: 0 },
    activities: [],
    stores: [],
  };
  assert.equal(parseSummary(raw, 1, 2, "weekly").inventoryValue, 0);
  assert.throws(() => parseSummary(raw, 2, 2, "weekly"));
  assert.throws(() => parseSummary(raw, 1, null, "weekly"));
  assert.throws(() => parseSummary(raw, 1, 2, "daily"));
  assert.throws(() =>
    parseSummary({ ...raw, inventoryValue: -8 }, 1, 2, "weekly"),
  );
});
