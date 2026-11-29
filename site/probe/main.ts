import net from "../../net.json";
import loadRulesWasm, { position_preview } from "../wasm/rules.js";
import { describeError, engineReport, initialSfen, rules, type EngineReport } from "./probe.js";

interface HeapMemory {
  jsHeapSizeLimit: number;
  totalJSHeapSize: number;
  usedJSHeapSize: number;
}

async function runWorker(): Promise<EngineReport> {
  const worker = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module" });
  const { promise, resolve, reject } = Promise.withResolvers<EngineReport>();
  worker.onmessage = (event: MessageEvent<EngineReport>) => resolve(event.data);
  worker.onerror = (event) => {
    reject(event.error ?? new Error(`Worker: ${event.message} (${event.filename}:${event.lineno}:${event.colno})`));
  };
  worker.onmessageerror = () => reject(new Error("Could not read the engine Worker report"));
  try {
    return await promise;
  } finally {
    worker.terminate();
  }
}

function performanceMemory(): HeapMemory | null {
  const memory = (performance as Performance & { memory?: HeapMemory }).memory;
  if (!memory) return null;
  const { jsHeapSizeLimit, totalJSHeapSize, usedJSHeapSize } = memory;
  return { jsHeapSizeLimit, totalJSHeapSize, usedJSHeapSize };
}

async function probe() {
  const userAgent = navigator.userAgent;
  const wasm: typeof WebAssembly & { Suspending?: unknown; promising?: unknown } = WebAssembly;
  const jspi = {
    Suspending: typeof wasm.Suspending === "function",
    promising: typeof wasm.promising === "function",
  };
  let engine = engineReport();
  let legality: boolean | null = null;
  try {
    engine = await runWorker();
    if (engine.search) {
      legality = false;
      await loadRulesWasm();
      position_preview(initialSfen, [engine.search.bestMove], rules);
      legality = true;
    }
  } catch (error) {
    engine.error = describeError(error);
  }
  // JSON has no bigint type; preserve the exact node count as a decimal string.
  const search = engine.search && { ...engine.search, nodes: engine.search.nodes.toString() };
  const report = { userAgent, jspi, crossOriginIsolated, ...engine, search, legality, performanceMemory: performanceMemory() };

  const observations = document.querySelector<HTMLDListElement>("#observations")!;
  for (const [label, value] of Object.entries({
    "ブラウザ": report.userAgent,
    "JSPI": report.jspi,
    "オリジン間の隔離": report.crossOriginIsolated,
    "ネットの取得と照合": report.network,
    "初期化時間 (ms)": report.initializationMs,
    "初期化直後の線形メモリ (バイト)": report.linearMemoryAfterInitBytes,
    "探索後の線形メモリ (バイト)": report.linearMemoryAfterSearchBytes,
    "探索結果": report.search,
    "最善手の合法性": report.legality,
    "performance.memory": report.performanceMemory,
    "エラー": report.error,
  })) {
    const term = document.createElement("dt");
    term.textContent = label;
    const detail = document.createElement("dd");
    detail.textContent = typeof value === "string" ? value : value === null ? "なし" : JSON.stringify(value, null, 2);
    observations.append(term, detail);
  }
  document.querySelector<HTMLTextAreaElement>("#report")!.value = JSON.stringify(report, null, 2);
  document.querySelector("#status")!.textContent = report.legality ? "最善手の合法性を確認しました。" : "確認に失敗しました。";
}

document.querySelector<HTMLAnchorElement>("#network-source")!.href = net.url;
void probe();
