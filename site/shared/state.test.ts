import { describe, expect, it } from "vitest";

import { INITIAL_BOARD_SFEN } from "@stepney141/minase-chushogi-ui/board";
import { INITIAL_START_POSITION } from "@stepney141/minase-chushogi-ui/start-position";

import {
  applyEngineInputs,
  rememberEngineInputs,
  DEFAULT_BOARD_ORIENTATION,
  DEFAULT_MOVETIME_MS,
  EVAL_GRAPH_MIN_LIMIT,
  MAX_CONNECTION_LOG_LINES,
  appendConnectionLog,
  appendKifuEntry,
  createConnectionLogs,
  createDefaultGameSettings,
  createEvalGraphPoints,
  createEvalGraphSegments,
  createKifuFromStartPosition,
  createKifuState,
  createSearchInfoBySeat,
  declaredSettingsDefaults,
  effectiveOptionLimit,
  effectiveSeatLimits,
  USI_HASH,
  flipBoardOrientation,
  describeClock,
  formatClockTime,
  formatEvalGraphSelection,
  formatGameCopyText,
  formatGoCommand,
  formatPositionCommand,
  getDisplayedBoardSfen,
  getDisplayedLastMove,
  getDisplayedPly,
  getEvalGraphLimit,
  isViewingLivePosition,
  nearestEvalGraphPly,
  prependLoadedEvaluations,
  updateSearchInfo,
  validateGameSettings,
  viewKifuPly,
  viewLivePosition,
  viewNextPosition,
  viewPreviousPosition,
  viewRecordedSearches,
} from "./state";
import type { GameSettings } from "./types";

const RULES = "L0,P0,R1,E0";
const HASH_LIMITS = { white: { usiHash: 32 } };
const CUSTOM_SFEN = "11k/12/12/12/12/12/12/12/12/12/12/K10G w - 41 12l";

describe("single-engine game settings", () => {
  it("creates engine defaults for one engine and marks the other seat human", () => {
    expect(createDefaultGameSettings(RULES, "black", { usiHash: 16 })).toEqual({
      ruleSet: RULES,
      startPosition: INITIAL_START_POSITION,
      seats: { black: { kind: "engine", usiHash: 16 }, white: { kind: "human" } },
      timeControl: {
        kind: "movetime",
        movetimeMs: { black: DEFAULT_MOVETIME_MS, white: DEFAULT_MOVETIME_MS },
      },
    });
  });

  it("takes the app's rules and the engine's declared hash default and initially disables ponder", () => {
    const settings = declaredSettingsDefaults({
      initialRules: RULES, maxHashMiB: 32, maxThreads: 1, handshakeComplete: true,
      options: [{ name: "USI_Hash", type: "spin", defaultValue: "16",
        declaration: "option name USI_Hash type spin default 16 min 1 max 32" }],
    }, "white");
    expect(settings.ruleSet).toBe(RULES);
    expect(settings.seats).toEqual({
      black: { kind: "human" }, white: { kind: "engine", usiHash: 16, ponder: false },
    });
  });

  it.each(["", "L0,P0,R1", "L0,L1,P0,R1,E0", "L0,P0,R0,E0"])("rejects invalid rules %j", (ruleSet) => {
    const settings = createDefaultGameSettings(ruleSet, "white");
    expect(validateGameSettings(settings, HASH_LIMITS).map(({ field }) => field)).toEqual(["ruleSet"]);
  });

  it("rejects a RuleSet containing whitespace", () => {
    const settings = createDefaultGameSettings(
      "L0, P0,R1,E0",
      "white",
    );

    expect(validateGameSettings(settings, HASH_LIMITS).map(({ field }) => field)).toEqual([
      "ruleSet",
    ]);
  });

  it("validates engine seats and skips human seats", () => {
    const settings: GameSettings = {
      ruleSet: "  ",
      startPosition: INITIAL_START_POSITION,
      seats: {
        black: { kind: "human" },
        white: { kind: "engine", usiHash: -1 },
      },
      timeControl: {
        kind: "movetime",
        movetimeMs: { black: Number.NaN, white: Number.NaN },
      },
    };

    expect(
      validateGameSettings(settings, HASH_LIMITS).map(({ field }) => field),
    ).toEqual(["ruleSet", "white.movetimeMs", "white.usiHash"]);
  });

  it("validates clock values as non-negative integers", () => {
    const settings: GameSettings = {
      ruleSet: "L1,L2,P0,P3,R1,E1,E3",
      startPosition: INITIAL_START_POSITION,
      seats: { black: { kind: "human" }, white: { kind: "engine" } },
      timeControl: { kind: "clock", mainTimeMs: -1, byoyomiMs: 1.5 },
    };

    expect(validateGameSettings(settings, HASH_LIMITS)).toEqual([
      {
        field: "mainTimeMs",
        message: "持ち時間は0以上の整数で入力してください。",
      },
      {
        field: "byoyomiMs",
        message: "秒読みは0以上の整数で入力してください。",
      },
    ]);
  });

  it("rejects only the byoyomi field when both clock values are zero", () => {
    const settings: GameSettings = {
      ruleSet: "L1,L2,P0,P3,R1,E1,E3",
      startPosition: INITIAL_START_POSITION,
      seats: { black: { kind: "human" }, white: { kind: "engine" } },
      timeControl: { kind: "clock", mainTimeMs: 0, byoyomiMs: 0 },
    };

    expect(validateGameSettings(settings, HASH_LIMITS)).toEqual([
      {
        field: "byoyomiMs",
        message: "持ち時間と秒読みの両方を0にすることはできません。",
      },
    ]);
  });

  it("accepts byoyomi-only and sudden-death clock settings", () => {
    const settings = createDefaultGameSettings("L1,L2,P0,P3,R1,E1,E3", "white");

    expect(
      validateGameSettings(
        {
          ...settings,
          timeControl: { kind: "clock", mainTimeMs: 0, byoyomiMs: 1_000 },
        },
        HASH_LIMITS,
      ),
    ).toEqual([]);
    expect(
      validateGameSettings(
        {
          ...settings,
          timeControl: { kind: "clock", mainTimeMs: 60_000, byoyomiMs: 0 },
        },
        HASH_LIMITS,
      ),
    ).toEqual([]);
  });
});

describe("time control", () => {
  it("formats movetime and clock go commands", () => {
    expect(
      formatGoCommand(
        { kind: "movetime", movetimeMs: { black: 100, white: 200 } },
        "white",
        undefined,
      ),
    ).toBe("go movetime 200");
    expect(
      formatGoCommand(
        { kind: "clock", mainTimeMs: 60_000, byoyomiMs: 10_000 },
        "black",
        { black: 59_123, white: 58_456 },
      ),
    ).toBe("go btime 59123 wtime 58456 byoyomi 10000");
  });

  it("rounds displayed milliseconds up to whole seconds and clamps at zero", () => {
    expect(formatClockTime(0)).toBe("00:00");
    expect(formatClockTime(999)).toBe("00:01");
    expect(formatClockTime(60_001)).toBe("01:01");
    expect(formatClockTime(-1)).toBe("00:00");
  });

  it("describes idle seats without consuming time", () => {
    expect(
      describeClock(
        { byoyomiMs: 10_000, mainMs: { black: 299_001, white: 120_000 } },
        50_000,
      ),
    ).toEqual({
      black: { main: "05:00", byoyomi: "10" },
      white: { main: "02:00", byoyomi: "10" },
    });
  });

  it("consumes main time, then byoyomi, and clamps an expired clock", () => {
    const clock = {
      byoyomiMs: 10_000,
      mainMs: { black: 5_000, white: 120_000 },
      running: { seat: "black" as const, startedAt: 1_000 },
    };

    expect(describeClock(clock, 5_001)).toEqual({
      black: { main: "00:01", byoyomi: "10" },
      white: { main: "02:00", byoyomi: "10" },
    });
    expect(describeClock(clock, 8_001).black).toEqual({
      main: "00:00",
      byoyomi: "8",
    });
    expect(describeClock(clock, 20_000).black).toEqual({
      main: "00:00",
      byoyomi: "0",
    });
  });
});

describe("search information", () => {
  it("retains the latest value of each field independently for each seat", () => {
    const initial = createSearchInfoBySeat();
    const withBlackDepth = updateSearchInfo(initial, "black", {
      depth: 8,
      nodes: 1_000,
    });
    const updated = updateSearchInfo(withBlackDepth, "black", {
      score: "+125",
      nodes: 2_000,
    });

    expect(updated.black).toEqual({ depth: 8, score: "+125", nodes: 2_000, variations: [] });
    expect(updated.white).toEqual({ variations: [] });
    expect(initial).toEqual({ black: { variations: [] }, white: { variations: [] } });
  });

  it("keeps ranked variations until a new first PV starts a shorter list", () => {
    let info = createSearchInfoBySeat();
    info = updateSearchInfo(info, "black", { depth: 2, multipv: 1, score: "cp 39", pv: "11l11k" });
    info = updateSearchInfo(info, "black", { multipv: 3, score: "cp 2", pv: "3i3h" });
    info = updateSearchInfo(info, "black", { multipv: 2, score: "cp 36", pv: "2l2k" });
    info = updateSearchInfo(info, "black", { multipv: 2, pv: "5l4k" });
    info = updateSearchInfo(info, "black", { multipv: 1, score: "cp 41" });
    info = updateSearchInfo(info, "black", { multipv: 3, score: "cp 0", nodes: 982, nps: 393563 });
    expect(info.black).toEqual({
      depth: 2, score: "cp 41", nodes: 982, nps: 393563,
      variations: [
        { rank: 1, score: "cp 39", pv: "11l11k" },
        { rank: 2, pv: "5l4k" },
        { rank: 3, score: "cp 2", pv: "3i3h" },
      ],
    });
    info = updateSearchInfo(info, "black", { depth: 3, multipv: 1, score: "cp 1", pv: "11l11k 2a2b" });
    expect(info.black.variations).toEqual([{ rank: 1, score: "cp 1", pv: "11l11k 2a2b" }]);
    info = updateSearchInfo(info, "black", { pv: "1i1h" });
    expect(info.black.variations).toEqual([{ rank: 1, pv: "1i1h" }]);
  });
});

describe("recorded searches", () => {
  const empty = { variations: [] };
  const first = { depth: 3, score: "cp 10", variations: [] };
  const second = { depth: 5, score: "cp 20", variations: [] };
  const fourth = { depth: 7, score: "cp 30", variations: [] };
  const twoMoves = appendKifuEntry(
    appendKifuEntry(createKifuState(INITIAL_BOARD_SFEN), "6i6h", INITIAL_BOARD_SFEN),
    "6d6e",
    INITIAL_BOARD_SFEN,
  );

  it("does not select records for the live position", () => {
    expect(viewRecordedSearches([first, second], twoMoves)).toBeUndefined();
  });

  it("shows Black's first and White's second record at ply two", () => {
    expect(viewRecordedSearches([first, second], viewKifuPly(twoMoves, 2))).toEqual({
      ply: 2, searchInfo: { black: first, white: second }, sourcePly: { black: 1, white: 2 },
    });
  });

  it("shows only Black's record at ply one and no records at the origin", () => {
    expect(viewRecordedSearches([first, second], viewKifuPly(twoMoves, 1))).toEqual({
      ply: 1, searchInfo: { black: first, white: empty }, sourcePly: { black: 1 },
    });
    expect(viewRecordedSearches([first, second], viewKifuPly(twoMoves, 0))).toEqual({
      ply: 0, searchInfo: { black: empty, white: empty }, sourcePly: {},
    });
  });

  it("shows White's record at ply one when White starts", () => {
    const kifu = appendKifuEntry(createKifuState(CUSTOM_SFEN), "1a2a", INITIAL_BOARD_SFEN);
    expect(viewRecordedSearches([first], viewKifuPly(kifu, 1))).toEqual({
      ply: 1, searchInfo: { black: empty, white: first }, sourcePly: { white: 1 },
    });
  });

  it("uses total ply for the seats and offsets the records by the loaded ply count", () => {
    const loaded = createKifuFromStartPosition(
      { baseSfen: INITIAL_BOARD_SFEN, moves: ["6i6h"] }, [INITIAL_BOARD_SFEN],
    );
    const kifu = appendKifuEntry(appendKifuEntry(loaded, "6d6e", INITIAL_BOARD_SFEN), "7i7h", INITIAL_BOARD_SFEN);
    expect(viewRecordedSearches([first, second], viewKifuPly(kifu, 1))).toEqual({
      ply: 1, searchInfo: { black: empty, white: empty }, sourcePly: {},
    });
    expect(viewRecordedSearches([first, second], viewKifuPly(kifu, 2))).toEqual({
      ply: 2, searchInfo: { black: empty, white: first }, sourcePly: { white: 2 },
    });
    expect(viewRecordedSearches([first, second], viewKifuPly(kifu, 3))).toEqual({
      ply: 3, searchInfo: { black: second, white: first }, sourcePly: { black: 3, white: 2 },
    });
  });

  it("shows the empty third record rather than looking back to the first", () => {
    const threeMoves = appendKifuEntry(twoMoves, "7i7h", INITIAL_BOARD_SFEN);
    const fourMoves = appendKifuEntry(threeMoves, "7d7e", INITIAL_BOARD_SFEN);
    expect(viewRecordedSearches([first, second, empty, fourth], viewKifuPly(fourMoves, 4))).toEqual({
      ply: 4, searchInfo: { black: empty, white: fourth }, sourcePly: { black: 3, white: 4 },
    });
  });

  it("shows no sources anywhere in a kifu made only of loaded moves", () => {
    const kifu = createKifuFromStartPosition(
      { baseSfen: INITIAL_BOARD_SFEN, moves: ["6i6h", "6d6e"] }, [INITIAL_BOARD_SFEN, INITIAL_BOARD_SFEN],
    );
    for (const ply of [0, 1, 2]) {
      expect(viewRecordedSearches([], viewKifuPly(kifu, ply))).toEqual({
        ply, searchInfo: { black: empty, white: empty }, sourcePly: {},
      });
    }
  });

  it("rejects a missing record in a nonempty game history", () => {
    expect(() => viewRecordedSearches([first], viewKifuPly(twoMoves, 2)))
      .toThrow("missing search record for ply 2");
  });
});

describe("evaluation graph", () => {
  it("normalizes each score to Black's perspective", () => {
    expect(createEvalGraphPoints(["cp 125", "cp 200"], "black")).toEqual([
      { ply: 1, seat: "black", kind: "cp", value: 125, display: "+125" },
      { ply: 2, seat: "white", kind: "cp", value: -200, display: "-200" },
    ]);
  });

  it("normalizes a White-first game and splits White's series at a missing score", () => {
    const points = createEvalGraphPoints(["cp 125", "mate 3", undefined, "cp -25", "mate 2"], "white");
    expect(points).toEqual([
      { ply: 1, seat: "white", kind: "cp", value: -125, display: "-125" },
      { ply: 2, seat: "black", kind: "mate", sign: 1, value: 3, display: "mate +3" },
      { ply: 4, seat: "black", kind: "cp", value: -25, display: "-25" },
      { ply: 5, seat: "white", kind: "mate", sign: -1, value: -2, display: "mate -2" },
    ]);
    expect(createEvalGraphSegments(points, 5, "white", 3_000, "white")).toEqual([
      [{ x: 1, y: -125 }],
      [{ x: 5, y: -3_000 }],
    ]);
    expect(createEvalGraphSegments(points, 5, "black", 3_000, "white")).toEqual([
      [{ x: 2, y: 3_000 }, { x: 4, y: -25 }],
    ]);
  });

  it("retains centipawn scores beyond the minimum display range", () => {
    expect(
      createEvalGraphPoints([
        "cp 4000",
        "cp 4000",
        "cp -4000",
        "cp -4000",
      ], "black"),
    ).toEqual([
      {
        ply: 1,
        seat: "black",
        kind: "cp",
        value: 4_000,
        display: "+4,000",
      },
      {
        ply: 2,
        seat: "white",
        kind: "cp",
        value: -4_000,
        display: "-4,000",
      },
      {
        ply: 3,
        seat: "black",
        kind: "cp",
        value: -4_000,
        display: "-4,000",
      },
      {
        ply: 4,
        seat: "white",
        kind: "cp",
        value: 4_000,
        display: "+4,000",
      },
    ]);
  });

  it("normalizes mate scores without assigning a graph limit", () => {
    expect(
      createEvalGraphPoints(["mate 3", "mate 3", "mate -4", "mate -1"], "black"),
    ).toEqual([
      {
        ply: 1,
        seat: "black",
        kind: "mate",
        sign: 1,
        value: 3,
        display: "mate +3",
      },
      {
        ply: 2,
        seat: "white",
        kind: "mate",
        sign: -1,
        value: -3,
        display: "mate -3",
      },
      {
        ply: 3,
        seat: "black",
        kind: "mate",
        sign: -1,
        value: -4,
        display: "mate -4",
      },
      {
        ply: 4,
        seat: "white",
        kind: "mate",
        sign: 1,
        value: 1,
        display: "mate +1",
      },
    ]);
  });

  it.each([
    { score: "mate +0", seat: "black", display: "mate +0", y: 6_000 },
    { score: "mate +0", seat: "white", display: "mate -0", y: -6_000 },
    { score: "mate -0", seat: "black", display: "mate -0", y: -6_000 },
    { score: "mate -0", seat: "white", display: "mate +0", y: 6_000 },
  ] as const)("plots $seat's $score at the correct edge with display $display", ({ score, seat, display, y }) => {
    const evals = seat === "black" ? [score] : [undefined, score];
    const points = createEvalGraphPoints(evals, "black");

    expect(points).toHaveLength(1);
    expect(points[0]?.display).toBe(display);
    expect(createEvalGraphSegments(points, evals.length, seat, 6_000, "black")).toEqual([
      [{ x: evals.length, y }],
    ]);
    expect(getEvalGraphLimit(points)).toBe(3_000);
    expect(formatEvalGraphSelection(points, evals.length)).toBe(
      `${evals.length}手目・${seat === "black" ? "先手" : "後手"}・${display}`,
    );
  });

  it("treats an explicit plus on nonzero mate scores identically to an unsigned score", () => {
    expect(createEvalGraphPoints(["mate +3", "mate +3"], "black")).toEqual(
      createEvalGraphPoints(["mate 3", "mate 3"], "black"),
    );
  });

  it.each(["cp +0", "cp +3", "mate +", "mate --0", "mate +-0", "mate 0.5"])(
    "rejects invalid graph score %s",
    (score) => {
      expect(() => createEvalGraphPoints([score], "black")).toThrow();
    },
  );

  it("treats mate 0 as missing", () => {
    expect(
      createEvalGraphPoints(["mate 0", "mate 0", "cp 30"], "black"),
    ).toEqual([
      {
        ply: 3,
        seat: "black",
        kind: "cp",
        value: 30,
        display: "+30",
      },
    ]);
    const points = createEvalGraphPoints(["mate 0", "mate 0"], "black");
    expect(createEvalGraphSegments(points, 2, "black", 3_000, "black")).toEqual([]);
    expect(createEvalGraphSegments(points, 2, "white", 3_000, "black")).toEqual([]);
  });

  it("skips missing scores without changing their ply or seat", () => {
    expect(createEvalGraphPoints([undefined, "cp 120", "cp 50"], "black")).toEqual([
      { ply: 2, seat: "white", kind: "cp", value: -120, display: "-120" },
      { ply: 3, seat: "black", kind: "cp", value: 50, display: "+50" },
    ]);
  });

  it("expands a symmetric limit in 3000 cp steps and ignores mate scores", () => {
    expect(getEvalGraphLimit(createEvalGraphPoints([], "black"))).toBe(
      EVAL_GRAPH_MIN_LIMIT,
    );
    expect(getEvalGraphLimit(createEvalGraphPoints(["cp 3000"], "black"))).toBe(3_000);
    expect(getEvalGraphLimit(createEvalGraphPoints(["cp 3001"], "black"))).toBe(6_000);
    expect(
      getEvalGraphLimit(createEvalGraphPoints(["cp -12001", "mate -1"], "black")),
    ).toBe(15_000);
  });

  it("keeps missing values as gaps and maps mate scores to the current limit", () => {
    const points = createEvalGraphPoints([
      "cp 120",
      "cp -40",
      undefined,
      "mate -3",
      "cp 240",
    ], "black");

    expect(createEvalGraphSegments(points, 5, "black", 6_000, "black")).toEqual([
      [{ x: 1, y: 120 }],
      [{ x: 5, y: 240 }],
    ]);
    expect(createEvalGraphSegments(points, 5, "white", 6_000, "black")).toEqual([
      [
        { x: 2, y: 40 },
        { x: 4, y: 6_000 },
      ],
    ]);
  });

  it("clamps a clicked x position to the nearest available ply", () => {
    expect(nearestEvalGraphPly(-1, 5)).toBe(0);
    expect(nearestEvalGraphPly(2.6, 5)).toBe(3);
    expect(nearestEvalGraphPly(12, 5)).toBe(5);
  });

  it("formats the selected evaluation and missing values", () => {
    const points = createEvalGraphPoints([
      "cp 4000",
      undefined,
      "mate 3",
    ], "black");

    expect(formatEvalGraphSelection(points, 0)).toBe("0手目・評価値なし");
    expect(formatEvalGraphSelection(points, 1)).toBe(
      "1手目・先手・+4,000",
    );
    expect(formatEvalGraphSelection(points, 2)).toBe("2手目・評価値なし");
    expect(formatEvalGraphSelection(points, 3)).toBe(
      "3手目・先手・mate +3",
    );
  });
});

describe("connection logs", () => {
  it("retains the most recent 200 lines separately for each seat", () => {
    const whiteEntry = { direction: "received" as const, line: "usiok" };
    let logs = appendConnectionLog(createConnectionLogs(), "white", whiteEntry);

    for (let index = 0; index < MAX_CONNECTION_LOG_LINES + 5; index += 1) {
      logs = appendConnectionLog(logs, "black", {
        direction: "received",
        line: `line ${index}`,
      });
    }

    expect(logs.black).toHaveLength(MAX_CONNECTION_LOG_LINES);
    expect(logs.black[0]?.line).toBe("line 5");
    expect(logs.black.at(-1)?.line).toBe("line 204");
    expect(logs.white).toEqual([whiteEntry]);
  });
});

describe("kifu and position navigation", () => {
  it("records loaded moves and their boards from the origin, following the latest board", () => {
    const first = "10k1/12/12/12/12/12/12/12/12/12/12/K10G b";
    const second = "10k1/12/12/12/12/12/12/12/12/12/12/K9G1 w";
    const kifu = createKifuFromStartPosition(
      { baseSfen: CUSTOM_SFEN, moves: ["1a2a", "1l2l"] }, [first, second],
    );
    expect(kifu.initialBoardSfen).toBe(CUSTOM_SFEN);
    expect(kifu.loadedPlyCount).toBe(2);
    expect(kifu.entries).toEqual([
      { move: "1a2a", boardSfen: first },
      { move: "1l2l", boardSfen: second },
    ]);
    expect(isViewingLivePosition(kifu)).toBe(true);
    expect(getDisplayedPly(kifu)).toBe(2);
  });

  it("starts at the origin without any records when there are no loaded moves", () => {
    const kifu = createKifuFromStartPosition({ baseSfen: CUSTOM_SFEN, moves: [] }, []);
    expect(kifu.loadedPlyCount).toBe(0);
    expect(kifu.entries).toEqual([]);
    expect(getDisplayedPly(kifu)).toBe(0);
    expect(getDisplayedBoardSfen(kifu)).toBe(CUSTOM_SFEN);
  });

  it("adds one missing evaluation per loaded move without changing the game evaluations", () => {
    const gameEvals = Object.freeze(["cp 125", undefined, "mate -3"]);
    expect(prependLoadedEvaluations(gameEvals, 0)).toEqual(["cp 125", undefined, "mate -3"]);
    expect(prependLoadedEvaluations(gameEvals, 2)).toEqual([
      undefined, undefined, "cp 125", undefined, "mate -3",
    ]);
  });

  it("stores the board after every move and navigates without mutating history", () => {
    const initial = createKifuState("initial-board");
    const afterFirst = appendKifuEntry(initial, "a1a2", "board-after-1");
    const live = appendKifuEntry(afterFirst, "b1b2", "board-after-2");
    const firstPly = viewKifuPly(live, 1);
    const initialPosition = viewPreviousPosition(firstPly);
    const forward = viewNextPosition(initialPosition);

    expect(initial.entries).toEqual([]);
    expect(afterFirst.entries).toEqual([
      { move: "a1a2", boardSfen: "board-after-1" },
    ]);
    expect(live.entries).toHaveLength(2);
    expect(getDisplayedPly(live)).toBe(2);
    expect(getDisplayedBoardSfen(live)).toBe("board-after-2");
    expect(isViewingLivePosition(live)).toBe(true);
    expect(getDisplayedBoardSfen(firstPly)).toBe("board-after-1");
    expect(getDisplayedBoardSfen(initialPosition)).toBe("initial-board");
    expect(getDisplayedBoardSfen(forward)).toBe("board-after-1");
  });

  it("keeps a selected past position fixed when a live move is appended", () => {
    const live = appendKifuEntry(
      createKifuState("initial-board"),
      "a1a2",
      "board-after-1",
    );
    const past = viewKifuPly(live, 1);
    const updated = appendKifuEntry(past, "b1b2", "board-after-2");

    expect(getDisplayedPly(updated)).toBe(1);
    expect(getDisplayedBoardSfen(updated)).toBe("board-after-1");
    expect(isViewingLivePosition(updated)).toBe(false);
    expect(getDisplayedBoardSfen(viewLivePosition(updated))).toBe("board-after-2");
  });

  it("enters live mode after advancing past the latest selected ply", () => {
    const live = appendKifuEntry(
      createKifuState("initial-board"),
      "a1a2",
      "board-after-1",
    );
    const latestPastPosition = viewKifuPly(live, 1);
    const returnedLive = viewNextPosition(latestPastPosition);

    expect(isViewingLivePosition(returnedLive)).toBe(true);
    expect(viewPreviousPosition(returnedLive).viewedPly).toBe(0);
  });

  it("rejects a ply outside the available history", () => {
    expect(() => viewKifuPly(createKifuState("initial-board"), 1)).toThrow(
      RangeError,
    );
  });

  it("returns the move before the displayed position", () => {
    const initial = createKifuState("initial-board");
    const first = appendKifuEntry(initial, "1a1b", "board-after-1");
    const live = appendKifuEntry(first, "2a2b", "board-after-2");

    expect(getDisplayedLastMove(initial)).toBeUndefined();
    expect(getDisplayedLastMove(viewKifuPly(live, 1))).toBe("1a1b");
    expect(getDisplayedLastMove(live)).toBe("2a2b");
  });
});

describe("board orientation", () => {
  it("starts with Black at the bottom and flips in both directions", () => {
    expect(DEFAULT_BOARD_ORIENTATION).toBe("black");
    expect(flipBoardOrientation("black")).toBe("white");
    expect(flipBoardOrientation("white")).toBe("black");
  });
});

describe("copy text", () => {
  it("formats the documented game fields and the complete position command", () => {
    expect(
      formatGameCopyText({
        ruleSet: "L1,L2,P0,P3,R1,E1,E3",
        startPosition: INITIAL_START_POSITION,
        engineNames: { black: "Minase A", white: "Minase B" },
        summary: {
          heading: "対局終了",
          termination: { result: "先手勝ち", reason: "後手投了" },
        },
        moves: ["a1a2", "b1b2"],
      }),
    ).toBe(
      [
        "RuleSet: L1,L2,P0,P3,R1,E1,E3",
        "先手: Minase A",
        "後手: Minase B",
        "結果: 先手勝ち",
        "終局理由: 後手投了",
        "position startpos moves a1a2 b1b2",
      ].join("\n"),
    );
  });

  it("copies the phase heading and an undecided reason during play", () => {
    expect(
      formatGameCopyText({
        ruleSet: "L0,P0,R1,E0",
        startPosition: INITIAL_START_POSITION,
        engineNames: { black: "あなた", white: "Minase" },
        summary: { heading: "対局中" },
        moves: [],
      }),
    ).toBe(
      [
        "RuleSet: L0,P0,R1,E0",
        "先手: あなた",
        "後手: Minase",
        "結果: 対局中",
        "終局理由: 未確定",
        "position startpos",
      ].join("\n"),
    );
  });

  it("omits the moves clause when the kifu is empty", () => {
    expect(formatPositionCommand(INITIAL_START_POSITION, [])).toBe("position startpos");
  });

  it("retains the custom SFEN and puts the prior moves before the game moves", () => {
    const startPosition = { baseSfen: CUSTOM_SFEN, moves: ["1a2a"] };
    expect(formatPositionCommand({ ...startPosition, moves: [] }, [])).toBe(`position sfen ${CUSTOM_SFEN}`);
    expect(formatPositionCommand(startPosition, [])).toBe(`position sfen ${CUSTOM_SFEN} moves 1a2a`);
    expect(formatPositionCommand(startPosition, ["12l11l"])).toBe(`position sfen ${CUSTOM_SFEN} moves 1a2a 12l11l`);
    expect(formatGameCopyText({
      ruleSet: "L0,P0,R1,E0",
      startPosition,
      engineNames: { black: "あなた", white: "Minase" },
      summary: { heading: "対局中" },
      moves: ["12l11l"],
    }).split("\n").at(-1)).toBe(`position sfen ${CUSTOM_SFEN} moves 1a2a 12l11l`);
  });
});

describe("declared spin options", () => {
  it.each([[32, 64, 32], [32, 24, 24]])("caps a hash default by the app (%d) and engine (%d)", (maxHashMiB, declaredMax, expected) => {
    const engine = {
      initialRules: RULES, maxHashMiB, handshakeComplete: true,
      options: [{ name: "USI_Hash", type: "spin", defaultValue: "64",
        declaration: `option name USI_Hash type spin default 64 min 1 max ${declaredMax}` }],
    };
    expect(declaredSettingsDefaults(engine, "white").seats.white).toMatchObject({ usiHash: expected });
    expect(effectiveSeatLimits(engine)).toEqual({ usiHash: expected });
  });

  it.each(["0", "-1", "1.5", "9007199254740992", "invalid"])("rejects invalid declared maxima %s", (maximum) => {
    const engine = {
      maxHashMiB: 32, handshakeComplete: true,
      options: [{ name: "usi_hash", type: "spin",
        declaration: `option name usi_hash type spin default 1 min 1 max ${maximum}` }],
    };
    expect(() => effectiveOptionLimit(engine, USI_HASH)).toThrow(/宣言上限が不正/);
  });

  it.each([0, -1, 1.5, Number.NaN, 9_007_199_254_740_992])("rejects invalid explicit hashes %s", (usiHash) => {
    const settings = createDefaultGameSettings(RULES, "white", { usiHash });
    expect(validateGameSettings(settings, HASH_LIMITS)).toEqual([
      { field: "white.usiHash", message: "後手のUSI_Hashは1以上の安全な整数で入力してください。" },
    ]);
  });

  it("requires an advertised cap to validate a hash", () => {
    const settings = createDefaultGameSettings(RULES, "white", { usiHash: 1 });
    expect(validateGameSettings(settings, {})).toEqual([
      { field: "white.usiHash", message: "後手のメモリ上限が未取得です。" },
    ]);
  });

  it("takes the MultiPV default and limit from its declaration, omitting it without a max", () => {
    const option = { name: "MultiPV", type: "spin", defaultValue: "3" };
    const declaration = "option name MultiPV type spin default 3 min 1";
    const engine = { initialRules: RULES, handshakeComplete: true, options: [{ ...option, declaration }] };
    const withMax = { ...engine, options: [{ ...option, declaration: `${declaration} max 35856` }] };
    expect(effectiveSeatLimits(withMax)).toEqual({ multiPv: 35856 });
    expect(effectiveSeatLimits(engine)).toEqual({});
    expect(declaredSettingsDefaults(withMax, "white").seats.white).toMatchObject({ multiPv: 3 });
    expect(declaredSettingsDefaults(engine, "white").seats.white).not.toHaveProperty("multiPv");
  });
});

describe("evaluation input drafts", () => {
  it("remembers the engine's inputs by name without modifying the previous drafts", () => {
    const stored = { "A型NNUE": { movetimeMs: 2400, usiHash: 16 }, "PST＋FM": { movetimeMs: 3200 } };
    const drafted = { movetimeMs: 4200, usiHash: 24, multiPv: 3, ponder: true };
    const result = rememberEngineInputs(stored, { white: "A型NNUE" }, { white: drafted }, ["white"]);
    expect(result).toEqual({ "A型NNUE": drafted, "PST＋FM": { movetimeMs: 3200 } });
    expect(stored["A型NNUE"]).toEqual({ movetimeMs: 2400, usiHash: 16 });
    expect(rememberEngineInputs(stored, { white: "A型NNUE" }, { white: drafted }, [])).toEqual(stored);
  });

  it.each([false, true])("restores the engine inputs and ponder=%s after moving the AI to the other seat", (ponder) => {
    const engine = {
      initialRules: RULES, maxHashMiB: 32, handshakeComplete: true,
      options: [{ name: "USI_Hash", type: "spin", defaultValue: "16",
        declaration: "option name USI_Hash type spin default 16 min 1 max 32" }],
    };
    const declared = declaredSettingsDefaults(engine, "black");
    const next = applyEngineInputs(declared, { black: "A型NNUE" }, {
      "A型NNUE": { movetimeMs: 2000, usiHash: 32, multiPv: 3, ponder },
    });
    expect(next).toEqual({
      ruleSet: RULES, startPosition: INITIAL_START_POSITION,
      seats: { black: { kind: "engine", usiHash: 32, ponder }, white: { kind: "human" } },
      timeControl: { kind: "movetime", movetimeMs: { black: 2000, white: 1000 } },
    });
    expect(declared.seats.black).toEqual({ kind: "engine", usiHash: 16, ponder: false });
    expect(applyEngineInputs(declared, { black: "PST＋FM" }, {})).toEqual(declared);
  });
});
