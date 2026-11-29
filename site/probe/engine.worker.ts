import loadEngineWasm, { initialize, linear_memory_bytes } from "../wasm/engine.js";
import { describeError, engineReport, initialSfen, rules } from "./probe.js";

async function probe() {
  const report = engineReport();
  const network = report.network;
  try {
    const response = await fetch(network.path, { mode: "same-origin" });
    network.httpStatus = response.status;
    if (!response.ok) {
      throw new Error(`Network download failed: HTTP ${response.status} ${response.statusText} (${network.path})`);
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    network.receivedBytes = bytes.byteLength;
    if (bytes.byteLength !== network.expectedBytes) {
      throw new Error(`Network length mismatch: expected ${network.expectedBytes} bytes, got ${bytes.byteLength}`);
    }

    const started = performance.now();
    let engine;
    try {
      await loadEngineWasm();
      network.sha256Verified = false;
      engine = initialize(bytes, network.expectedSha256);
      network.sha256Verified = true;
    } finally {
      report.initializationMs = performance.now() - started;
    }
    report.linearMemoryAfterInitBytes = linear_memory_bytes();
    report.search = engine.search(initialSfen, rules, 6, 1);
    report.linearMemoryAfterSearchBytes = linear_memory_bytes();
  } catch (error) {
    report.error = describeError(error);
  }
  postMessage(report);
}

void probe();
