import "./shared/styles.css";
import net from "../net.json";
import chartLicense from "../node_modules/chart.js/LICENSE.md?raw";
import coreLicense from "./licenses/minase-core.txt?raw";
import pieceLicense from "./pieces/ryoko_1kanji/LICENSE.md?raw";

import { queryElement } from "./shared/dom";
import { fetchEngines } from "./shared/engines";

const INITIAL_RULE_SET = "L0,P0,R1,E0";
declare const __APP_REVISION__: string;
declare const __MINASE_VERSION__: string;

const root = queryElement<HTMLDivElement>("#app");
const appSource = `https://github.com/stepney141/minase-chushogi-wasm`;
queryElement<HTMLAnchorElement>("#app-source").href = `${appSource}/tree/${__APP_REVISION__}`;
queryElement<HTMLAnchorElement>("#app-license").href = `${appSource}/blob/${__APP_REVISION__}/LICENSE`;
const minaseSource = queryElement<HTMLAnchorElement>("#minase-source");
minaseSource.href = `https://github.com/stepney141/minase/tree/v${__MINASE_VERSION__}`;
minaseSource.textContent = `minase ${__MINASE_VERSION__}`;
queryElement<HTMLAnchorElement>("#minase-crate").href = `https://crates.io/crates/minase/${__MINASE_VERSION__}`;
queryElement<HTMLAnchorElement>("#network-source").href = net.url;
queryElement("#network-revision").textContent = new URL(net.url).pathname.split("/")[4];
queryElement("#piece-notice").textContent = pieceLicense;
queryElement("#core-notice").textContent = coreLicense;
queryElement("#chart-notice").textContent = chartLicense;

const wasm = globalThis.WebAssembly as typeof WebAssembly & { Suspending?: unknown; promising?: unknown };
if (typeof wasm?.Suspending !== "function" || typeof wasm?.promising !== "function") {
  root.innerHTML = `
    <main id="unsupported-browser" class="app-shell">
      <h1>このブラウザでは対局できません</h1>
      <p>このブラウザは WebAssembly の JSPI に対応していません。</p>
      <p>Chrome（Android 版を含む）137 以降、Firefox 153 以降で開いてください。</p>
      <p>Edge 137 以降、Safari 27 以降（iOS 27 以降）も JSPI に対応していますが、対局の動作は未検証です。</p>
    </main>`;
} else {
  void Promise.all([import("./human-vs-ai/page"), fetchEngines()]).then(([{ mountHumanVsAiPage }, engines]) => {
    mountHumanVsAiPage(root, engines, INITIAL_RULE_SET);
  }).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    const status = document.createElement("p");
    status.className = "app-shell";
    status.setAttribute("role", "alert");
    status.textContent = `対局画面を開けません: ${message}`;
    root.replaceChildren(status);
  });
}
