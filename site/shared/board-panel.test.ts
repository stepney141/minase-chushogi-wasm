// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { Shogiground } from "shogiground";
import type { DestinationQuery } from "@stepney141/minase-chushogi-ui/board";
import { boardPanelTemplate, createBoardPanel } from "./board-panel";

vi.mock("shogiground", async (importOriginal) => {
  const original = await importOriginal<{ Shogiground: typeof Shogiground }>();
  return { ...original, Shogiground: vi.fn(original.Shogiground) };
});

afterEach(() => {
  for (const result of vi.mocked(Shogiground).mock.results) {
    if (result.type === "return" && !result.value.state.dom.destroyed) result.value.destroy();
  }
  vi.clearAllTimers();
  vi.useRealTimers();
  document.body.replaceChildren();
});

it("does not query game destinations when moving a piece on the start-position editor board", () => {
  vi.useFakeTimers();
  // A gote king on 1a, a sente king on 12l, and a sente gold on 1l.
  const initialSfen = "11k/12/12/12/12/12/12/12/12/12/12/K10G w 5f 41 2a";
  const queryDestinations = vi.fn<DestinationQuery>().mockResolvedValue([]);
  document.body.innerHTML = boardPanelTemplate();
  const panel = createBoardPanel(document.body, initialSfen, "black", queryDestinations);
  panel.editPosition({
    initial: { startPosition: { baseSfen: initialSfen, moves: [] }, boardSfen: initialSfen, boards: [] },
    rules: "L1,L2,P0,P3,R1,E1,E3",
    preview: vi.fn(),
    finish: vi.fn(),
  });

  const editorBoard = vi.mocked(Shogiground).mock.results.at(-1)!.value;
  editorBoard.selectSquare("1a");
  vi.advanceTimersByTime(1);
  editorBoard.selectSquare("2a");
  vi.advanceTimersByTime(1);

  expect(editorBoard.getBoardSfen()).toBe("10k1/12/12/12/12/12/12/12/12/12/12/K10G");
  expect(queryDestinations).not.toHaveBeenCalled();
});
