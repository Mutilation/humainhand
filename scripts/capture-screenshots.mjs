// Captures docs/screenshots/*.png from a deployed environment with headless Microsoft Edge
// (DevTools protocol, Node built-ins only). Read-only: it opens pages and checks a downloaded JSON in /verify.
//
//   node scripts/capture-screenshots.mjs https://preview-ps5e--humainhand.amplify.app a2bb4087f1d8
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const [site, slug] = process.argv.slice(2);
if (!site || !slug) throw new Error("Usage: node scripts/capture-screenshots.mjs <site url> <demo slug>");
const outDir = resolve("docs/screenshots");
mkdirSync(outDir, { recursive: true });
const work = mkdtempSync(join(tmpdir(), "hh-shots-"));

const edge = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
if (!edge) throw new Error("Microsoft Edge not found.");
const port = 9333;
const browser = spawn(edge, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${join(work, "profile")}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let target;
for (let i = 0; i < 40 && !target; i++) {
  await sleep(250);
  try {
    target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
  } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let nextId = 0;
const pending = new Map();
ws.addEventListener("message", (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { ok, fail } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? fail(new Error(msg.error.message)) : ok(msg.result);
  }
});
const send = (method, params = {}) =>
  new Promise((ok, fail) => {
    const id = ++nextId;
    pending.set(id, { ok, fail });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;
async function waitFor(expression, ms = 20000) {
  for (let t = 0; t < ms; t += 250) {
    if (await evaluate(expression)) return;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}
const textIs = (s) => `document.body && document.body.innerText.includes(${JSON.stringify(s)})`;

async function viewport(width, height, mobile = false) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
}
async function open(path, readyText) {
  await send("Page.navigate", { url: site + path });
  await sleep(500);
  await waitFor(textIs(readyText));
  await sleep(600);
}
async function shot(name, { fullPage = false } = {}) {
  let params = { format: "png" };
  if (fullPage) {
    const { cssContentSize: s } = await send("Page.getLayoutMetrics");
    params = { ...params, captureBeyondViewport: true, clip: { x: 0, y: 0, width: s.width, height: s.height, scale: 1 } };
  }
  const { data } = await send("Page.captureScreenshot", params);
  writeFileSync(join(outDir, name), Buffer.from(data, "base64"));
  console.log("saved", `docs/screenshots/${name}`);
}
async function dropFile(file, readyText) {
  const { root } = await send("DOM.getDocument");
  const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector: 'input[type="file"]' });
  await send("DOM.setFileInputFiles", { nodeId, files: [file] });
  await waitFor(textIs(readyText));
  await sleep(400);
}

await send("Page.enable");
await send("Runtime.enable");

// Desktop
await viewport(1280, 900);
await open("/", "See a sample proof");
await shot("landing.png", { fullPage: true });
await open(`/p/${slug}`, "Verified: chain intact");
await shot("proof-page.png");

// /verify with a real export: get it the same way the proof page builds it, save a good and a changed copy.
await open(`/verify?p=${slug}`, "Verified: chain intact");
const json = await evaluate(`document.querySelector("#json-paste").value`);
const passFile = join(work, `humainhand-export-${slug}.json`);
const failFile = join(work, `humainhand-export-${slug}-changed.json`);
writeFileSync(passFile, json);
const changed = JSON.parse(json);
const k = Math.min(2, changed.entries.length) - 1;
changed.entries[k].content = changed.entries[k].content.replace(/[a-z]/, (c) => (c === "a" ? "b" : "a"));
writeFileSync(failFile, JSON.stringify(changed, null, 2));
await open("/verify", "Verify a proof");
await dropFile(passFile, "Verified: chain intact");
await evaluate(`document.querySelector("#json-paste").value = ""; document.querySelector("#json-paste").dispatchEvent(new Event("input", { bubbles: true }))`);
await shot("verify-pass.png");
await open("/verify", "Verify a proof");
await dropFile(failFile, "Chain broken at entry");
await shot("verify-fail.png");

// Print layout, page 1 (A4 width at 96 dpi, 14 mm margins), print media emulated
await viewport(688, 1018);
await open(`/p/${slug}`, "Verified: chain intact");
await send("Emulation.setEmulatedMedia", { media: "print" });
await sleep(500);
await shot("print-qr.png");
await send("Emulation.setEmulatedMedia", { media: "" });

// Phone (390 px wide, like a recent iPhone)
await viewport(390, 844, true);
await open("/", "See a sample proof");
await shot("phone-landing.png");
await open(`/p/${slug}`, "Verified: chain intact");
await shot("phone-proof.png");

ws.close();
browser.kill();
