// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import type { GameSnapshot } from "./game";
import { createStatusCard, statusCardTemplate } from "./status-card";

afterEach(() => document.body.replaceChildren());

describe("ponder activity", () => {
  it("shows the pondering seat alongside the active seat and clears it after the search ends", () => {
    document.body.innerHTML = statusCardTemplate();
    const card = createStatusCard(document.body);
    const snapshot: GameSnapshot = {
      phase: "playing",
      engines: {
        black: { options: [], handshakeComplete: true },
        white: { options: [], handshakeComplete: false },
      },
      activeSeat: "white",
      turnActivity: "awaiting-human-move",
      ponderingSeats: ["black"],
      moves: [],
      evals: [],
      searches: [],
      boardSnapshots: [],
    };
    const engineNames = { black: "Minase", white: "あなた" };
    card.render({ snapshot, engineNames });
    expect(document.querySelector("#black-activity")?.textContent).toBe("先読み中");
    expect(document.querySelector("#white-activity")?.textContent).toBe("手番 · 入力待ち");
    expect(document.querySelector("#black-seat")?.classList.contains("active")).toBe(false);
    expect(document.querySelector("#white-seat")?.classList.contains("active")).toBe(true);
    card.render({ snapshot: { ...snapshot, ponderingSeats: [] }, engineNames });
    expect(document.querySelector("#black-activity")?.textContent).toBe("");
    card.render({ snapshot: { ...snapshot, phase: "finished", ponderingSeats: [] }, engineNames });
    expect(document.querySelector("#black-activity")?.textContent).toBe("");
    expect(document.querySelector("#white-activity")?.textContent).toBe("");
  });
});
