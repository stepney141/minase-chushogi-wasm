import net from "../../net.json";
import type { SearchOutcome } from "../wasm/engine.js";

export const initialSfen = "lfcsgekgscfl/a1b1txot1b1a/mvrhdqndhrvm/pppppppppppp/3i4i3/12/12/3I4I3/PPPPPPPPPPPP/MVRHDNQDHRVM/A1B1TOXT1B1A/LFCSGKEGSCFL b - 1";
export const rules = "L0,P0,R1,E0";

export interface EngineReport {
  network: {
    path: string;
    httpStatus: number | null;
    expectedBytes: number;
    receivedBytes: number | null;
    expectedSha256: string;
    sha256Verified: boolean | null;
  };
  initializationMs: number | null;
  linearMemoryAfterInitBytes: number | null;
  linearMemoryAfterSearchBytes: number | null;
  search: SearchOutcome | null;
  error: string | null;
}

export function engineReport(): EngineReport {
  return {
    network: {
      path: `${import.meta.env.BASE_URL}nets/${net.sha256}.nnue`,
      httpStatus: null,
      expectedBytes: net.bytes,
      receivedBytes: null,
      expectedSha256: net.sha256,
      sha256Verified: null,
    },
    initializationMs: null,
    linearMemoryAfterInitBytes: null,
    linearMemoryAfterSearchBytes: null,
    search: null,
    error: null,
  };
}

export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const description = error.toString();
  if (!error.stack) return description;
  return error.stack.startsWith(description) ? error.stack : `${description}\n${error.stack}`;
}
