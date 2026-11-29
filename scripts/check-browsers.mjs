import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import puppeteer from "puppeteer-core";
import { preview } from "vite";

const { values } = parseArgs({
  options: { page: { type: "string" }, browser: { type: "string" }, query: { type: "string" } },
});
const { page: pageName, browser: browserName, query } = values;
if ((pageName !== "script" && pageName !== "deep") || (browserName !== "chrome" && browserName !== "firefox")) {
  throw new Error("Usage: npm run check:browsers -- --page script|deep --browser chrome|firefox [--query 'key=value']");
}

const command = browserName === "chrome" ? "google-chrome-stable" : "firefox";
const executablePath = execFileSync("sh", ["-c", 'command -v "$1"', "sh", command], { encoding: "utf8" }).trim();
const host = "127.0.0.1";
const server = await preview({ preview: { host, port: 0 } });
try {
  const { port } = server.httpServer.address();
  const url = new URL(`${server.config.base}${pageName}/`, `http://${host}:${port}`);
  if (query !== undefined) url.search = query;
  const browser = await puppeteer.launch({
    browser: browserName,
    protocol: browserName === "firefox" ? "webDriverBiDi" : "cdp",
    executablePath,
    headless: true,
  });
  try {
    const page = await browser.newPage();
    const { promise: failed, reject } = Promise.withResolvers();
    page.once("pageerror", reject);
    const result = async () => {
      await page.goto(url.href, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => document.querySelector("#report")?.getAttribute("data-done") === "true", {
        timeout: pageName === "deep" ? 900_000 : 240_000,
      });
      return page.$eval("#report", (field) => field.value);
    };
    const json = await Promise.race([result(), failed]);
    process.stdout.write(`${json}\n`);
    process.exitCode = JSON.parse(json).pass ? 0 : 1;
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
