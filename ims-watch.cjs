const { parseEnv } = require("node:util");
const { readFileSync } = require("node:fs");
const { randomBytes } = require("node:crypto");
const readline = require("node:readline/promises");
const marker = () => "IMSQA-" + randomBytes(4).toString("hex").toUpperCase();
function match(obj, tag) {
  if (typeof obj === "string") return obj.trim() === tag;
  if (!obj || typeof obj !== "object") return false;
  return Object.entries(obj).some(
    ([key, value]) =>
      !/(token|password|secret|message|search|filter|query|url|pagination)/i.test(
        key,
      ) && match(value, tag),
  );
}
function observe(ctx, origin, state) {
  function path(req) {
    const u = new URL(req.url());
    return req.method() !== "OPTIONS" &&
      u.origin === origin &&
      /^\/(sql\/v3|api)\//.test(u.pathname)
      ? u.pathname
      : null;
  }
  ctx.on("requestfailed", (req) => {
    const p = path(req);
    if (p) console.log("[NETWORK ERROR]", req.method(), p);
  });
  ctx.on("response", async (res) => {
    const req = res.request(),
      p = path(req);
    if (!p) return;
    const method = req.method(),
      tag = state.tag,
      fresh = state.fresh;
    let data;
    if (/json/i.test(res.headers()["content-type"] || "")) {
      try {
        data = await res.json();
      } catch {
        console.log("[UNREADABLE]", method, p, res.status());
        return;
      }
    }
    const auth = /\/(login|logout|me)$/.test(p);
    const write = !auth && ["POST", "PUT", "PATCH", "DELETE"].includes(method);
    const ok = res.ok() && data?.success !== false;
    console.log(
      !ok
        ? "[FAIL]"
        : p.endsWith("/qt-preview")
          ? "[PREVIEW]"
          : write
            ? "[WRITE ACK]"
            : "[HTTP OK]",
      method,
      p,
      "->",
      res.status(),
    );
    if (ok && !auth && method === "GET" && match(data, tag))
      console.log(
        fresh ? "[FRESH GET MATCH]" : "[GET MATCH]",
        p,
        "Check the record ID and field in the UI.",
      );
  });
}
async function main() {
  let origin;
  try {
    origin = new URL(
      parseEnv(readFileSync(".env.local", "utf8")).NEXT_PUBLIC_IMS_API_URL,
    ).origin;
  } catch {
    throw Error(
      "Run in the IMS project folder and set NEXT_PUBLIC_IMS_API_URL in .env.local.",
    );
  }
  let chromium;
  try {
    ({ chromium } = require("./.ims-tools/node_modules/playwright"));
  } catch {
    throw Error("Run npm.cmd install --prefix .ims-tools playwright");
  }
  console.log("API:", origin, "| Real submissions. Use staging for tests.");
  let browser;
  for (const channel of ["msedge", "chrome", undefined]) {
    try {
      browser = await chromium.launch({ channel, headless: false });
      break;
    } catch {}
  }
  if (!browser)
    throw Error(
      "Install Chromium with .\\.ims-tools\\node_modules\\.bin\\playwright.cmd install chromium",
    );
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  browser.on("disconnected", () => rl.close());
  let ctx;
  const state = { tag: marker(), fresh: false };
  async function start() {
    if (ctx) await ctx.close();
    ctx = await browser.newContext({ serviceWorkers: "block" });
    observe(ctx, origin, state);
    const page = await ctx.newPage();
    try {
      await page.goto("http://localhost:3000/login", {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
    } catch {
      throw Error("Start npm.cmd run dev on port 3000 and retry.");
    }
    console.log("Test value:", state.tag);
    console.log(
      state.fresh
        ? "Sign in again and find the saved record."
        : "Sign in and use the test value in a searchable text field.",
    );
    console.log(
      "fresh = close this session and open a clean one | next = new test value | quit = exit",
    );
  }
  try {
    await start();
    for await (const line of rl) {
      const cmd = line.trim().toLowerCase();
      if (cmd === "quit") break;
      if (cmd === "fresh") {
        state.fresh = true;
        await start();
      } else if (cmd === "next") {
        state.tag = marker();
        state.fresh = false;
        console.log("New test value:", state.tag);
      } else console.log("Use fresh, next or quit.");
    }
  } finally {
    rl.close();
    await browser.close();
  }
}
module.exports = { observe };
if (require.main === module)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
