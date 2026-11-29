import type { PositionPreview } from "@stepney141/minase-chushogi-ui/position-preview";
import { position_preview } from "../wasm/rules.js";
import { initializeRules } from "./rules-wasm";

export async function fetchPositionPreview(
  base: string,
  moves: readonly string[],
  rules: string,
): Promise<PositionPreview> {
  await initializeRules();
  // The binding splits its string arguments on ASCII whitespace.
  return position_preview(base, [moves.join(" ")], rules);
}
