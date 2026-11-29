import { position_preview } from "../wasm/rules.js";
import { initializeRules } from "./rules-wasm";

export interface PositionPreview {
  readonly sfen: string;
  readonly boards: readonly string[];
}

export async function fetchPositionPreview(
  base: string,
  moves: readonly string[],
  rules: string,
): Promise<PositionPreview> {
  await initializeRules();
  // The binding splits its string arguments on ASCII whitespace.
  return position_preview(base, [moves.join(" ")], rules);
}
