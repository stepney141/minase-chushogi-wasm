import type { Evaluation } from "../../crates/engine/web/protocol";
import type { Seat } from "./types";

export interface EngineEntry {
  readonly name: string;
  readonly protocol: "usi";
  readonly evaluation: Evaluation;
}

export type EngineAssignment = Readonly<Partial<Record<Seat, string>>>;

export async function fetchEngines(): Promise<EngineEntry[]> {
  return [
    { name: "A型NNUE", protocol: "usi", evaluation: "nnue" },
    { name: "PST＋FM", protocol: "usi", evaluation: "pst" },
  ];
}
