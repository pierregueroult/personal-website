// Minimal Chrome DevTools Protocol driver: node cdp.mjs <plan.json>
// plan: { width, height, reducedMotion, steps: [{ go }, { eval }, { wait }, { shot }, { pdf }, { key }] }
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const plan = JSON.parse(readFileSync(process.argv[2], "utf8"));
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), "cdp-"));
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
  "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  "--no-first-run", "--hide-scrollbars", "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i += 1) {
  try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.find((t) => t.type === "page")) break; } catch {}
  await sleep(200);
}
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
const logs = [];
ws.addEventListener("message", (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
  if (msg.method === "Runtime.exceptionThrown") logs.push(`EXCEPTION ${msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text}`);
  if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(msg.params.type)) logs.push(`${msg.params.type} ${msg.params.args.map((a) => a.value ?? a.description).join(" ")}`);
  if (msg.method === "Log.entryAdded" && ["error", "warning"].includes(msg.params.entry.level)) logs.push(`${msg.params.entry.level} ${msg.params.entry.text} ${msg.params.entry.url || ""}`);
});
const send = (method, params = {}) => new Promise((resolve) => { id += 1; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });

await send("Runtime.enable");
await send("Log.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: plan.width, height: plan.height, deviceScaleFactor: 1, mobile: plan.width < 600 });
if (plan.reducedMotion) await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
if (plan.touch) await send("Emulation.setTouchEmulationEnabled", { enabled: true });

for (const step of plan.steps) {
  if (step.go) { await send("Page.navigate", { url: step.go }); await sleep(step.settle ?? 2500); }
  if (step.wait) await sleep(step.wait);
  if (step.eval) {
    const res = await send("Runtime.evaluate", { expression: `(async () => { ${step.eval} })()`, awaitPromise: true, returnByValue: true });
    console.log("EVAL", JSON.stringify(res.result?.result?.value ?? res.result?.exceptionDetails?.exception?.description ?? res));
  }
  if (step.mouse) await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: step.mouse[0], y: step.mouse[1] });
  if (step.click) {
    const [x, y] = step.click;
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  }
  if (step.key) {
    const [key, modifiers = 0] = step.key;
    await send("Input.dispatchKeyEvent", { type: "keyDown", key, modifiers, text: key.length === 1 && !modifiers ? key : undefined, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, windowsVirtualKeyCode: key.length === 1 ? key.toUpperCase().charCodeAt(0) : { ArrowDown: 40, ArrowUp: 38, Enter: 13, Escape: 27 }[key] });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key, modifiers, code: key.length === 1 ? `Key${key.toUpperCase()}` : key });
    await sleep(step.after ?? 400);
  }
  if (step.type) { await send("Input.insertText", { text: step.type }); await sleep(400); }
  if (step.shot) {
    const res = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    writeFileSync(step.shot, Buffer.from(res.result.data, "base64"));
    console.log("SHOT", step.shot);
  }
  if (step.pdf) {
    const res = await send("Page.printToPDF", { preferCSSPageSize: true, printBackground: true });
    writeFileSync(step.pdf, Buffer.from(res.result.data, "base64"));
    console.log("PDF", step.pdf);
  }
}
console.log("LOGS", JSON.stringify(logs, null, 1));
ws.close();
chrome.kill();
process.exit(0);
