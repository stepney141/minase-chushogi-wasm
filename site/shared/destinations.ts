import { destination_squares } from "../wasm/rules.js";
import { initializeRules } from "./rules-wasm";

export async function fetchDestinations(board: string, square: string): Promise<string[]> {
  await initializeRules();
  return destination_squares(board, square);
}
