import { seatName, tr } from "@stepney141/minase-chushogi-ui/i18n";
import { parseRuleSet } from "@stepney141/minase-chushogi-ui/rules";
import { SEATS, type BoardOrientation, type Seat } from "@stepney141/minase-chushogi-ui/seat";
import { INITIAL_START_POSITION, formatPositionBase, isInitialStartPosition, type StartPosition } from "@stepney141/minase-chushogi-ui/start-position";
import type { EngineAssignment } from "./engines";
import type {
  ConnectionLogEntry,
  ConnectionLogs,
  GameCopyData,
  GameSettings,
  KifuState,
  SearchDisplay,
  SearchInfo,
  SearchInfoBySeat,
  SeatSettings,
  SeatSpinValues,
  SpinField,
  SettingsField,
  SettingsValidationError,
  TimeControl,
} from "./types";
import type { ClockSnapshot, EngineMetadata } from "./game";

const evalScoreFormatter = new Intl.NumberFormat("ja-JP");

export const DEFAULT_MOVETIME_MS = 1_000;
export const MAX_CONNECTION_LOG_LINES = 200;
export const DEFAULT_BOARD_ORIENTATION: BoardOrientation = "black";
export const EVAL_GRAPH_MIN_LIMIT = 3_000;
export const EVAL_GRAPH_LIMIT_STEP = 3_000;

export type EvalGraphPoint = {
  readonly ply: number;
  readonly seat: Seat;
  readonly value: number;
  readonly display: string;
} & (
  | { readonly kind: "cp" }
  | { readonly kind: "mate"; readonly sign: 1 | -1 }
);

export interface EvalGraphDatum {
  readonly x: number;
  readonly y: number;
}

export interface LimitedSpinOption {
  readonly name: "USI_Hash" | "MultiPV";
  readonly field: SpinField;
  readonly id: "usi-hash" | "multipv";
  readonly engineLimitKey?: "maxHashMiB";
  readonly unit: string;
  readonly limitLabel: string;
}

export const USI_HASH: LimitedSpinOption = {
  name: "USI_Hash",
  field: "usiHash",
  id: "usi-hash",
  engineLimitKey: "maxHashMiB",
  unit: "MiB",
  limitLabel: tr({ ja: "メモリ上限", en: "memory limit" }),
};
export const LIMITED_SPIN_OPTIONS: readonly LimitedSpinOption[] = [
  USI_HASH,
  { name: "MultiPV", field: "multiPv", id: "multipv", unit: "", limitLabel: tr({ ja: "読み筋の本数の上限", en: "PV count limit" }) },
];

export interface SeatInputs {
  readonly movetimeMs?: number;
  readonly usiHash?: number;
  readonly multiPv?: number;
  readonly ponder?: boolean;
}

export type EngineInputs = Readonly<Record<string, SeatInputs>>;

export function rememberEngineInputs(
  store: EngineInputs,
  assignment: EngineAssignment,
  drafts: Partial<Record<Seat, SeatInputs>>,
  initializedSeats: readonly Seat[],
): EngineInputs {
  let result = { ...store };
  for (const seat of SEATS) {
    const name = assignment[seat];
    const draft = drafts[seat];
    if (initializedSeats.includes(seat) && name !== undefined && draft !== undefined) {
      result = { ...result, [name]: { ...draft } };
    }
  }
  return result;
}

export function applyEngineInputs(
  declared: GameSettings,
  assignment: EngineAssignment,
  store: EngineInputs,
): GameSettings {
  const seats = { ...declared.seats };
  let timeControl = declared.timeControl;
  for (const seat of SEATS) {
    const name = assignment[seat];
    const inputs = name === undefined || !Object.hasOwn(store, name) ? undefined : store[name];
    const seatSettings = seats[seat];
    if (inputs === undefined || seatSettings.kind !== "engine") continue;
    if (inputs.movetimeMs !== undefined && timeControl.kind === "movetime") {
      timeControl = {
        ...timeControl,
        movetimeMs: { ...timeControl.movetimeMs, [seat]: inputs.movetimeMs },
      };
    }
    const values: Partial<Record<SpinField, number>> = {};
    for (const { field } of LIMITED_SPIN_OPTIONS) {
      if (seatSettings[field] !== undefined && inputs[field] !== undefined) {
        values[field] = inputs[field];
      }
    }
    seats[seat] = {
      ...seatSettings,
      ...values,
      ...(seatSettings.ponder !== undefined && inputs.ponder !== undefined
        ? { ponder: inputs.ponder }
        : {}),
    };
  }
  return { ...declared, seats, timeControl };
}

export function createDefaultGameSettings(
  ruleSet: string,
  engineSeat: Seat,
  declaredDefaults: SeatSpinValues = {},
): GameSettings {
  return {
    ruleSet,
    startPosition: INITIAL_START_POSITION,
    seats: {
      black: engineSeat === "black" ? createDefaultSeatSettings(declaredDefaults) : { kind: "human" },
      white: engineSeat === "white" ? createDefaultSeatSettings(declaredDefaults) : { kind: "human" },
    },
    timeControl: {
      kind: "movetime",
      movetimeMs: {
        black: DEFAULT_MOVETIME_MS,
        white: DEFAULT_MOVETIME_MS,
      },
    },
  };
}

export function declaredSettingsDefaults(
  engine: EngineMetadata,
  seat: Seat,
): GameSettings {
  if (engine.initialRules === undefined) {
    throw new Error(tr({ ja: "規則の初期値が未設定です。", en: "The default rules are not set." }));
  }
  const defaults: Partial<Record<SpinField, number>> = {};
  for (const option of LIMITED_SPIN_OPTIONS) {
    const declared = declaredOptionDefault(engine, option.name);
    if (declared === undefined) continue;
    const parsed = Number(declared);
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      const limit = effectiveOptionLimit(engine, option);
      if (limit === undefined) {
        if (option.engineLimitKey === undefined) continue;
        throw new Error(tr({
          ja: `${seat}の${option.limitLabel}がありません。`,
          en: `The ${option.limitLabel} for ${seatName(seat)} is missing.`,
        }));
      }
      defaults[option.field] = Math.min(parsed, limit);
    }
  }
  const settings = createDefaultGameSettings(engine.initialRules, seat, defaults);
  return { ...settings, seats: { ...settings.seats, [seat]: { ...settings.seats[seat], ponder: false } } };
}

function declaredOptionDefault(
  engine: EngineMetadata,
  name: string,
): string | undefined {
  return engine.options.find(
    (option) => option.name.toLowerCase() === name.toLowerCase(),
  )?.defaultValue;
}

function createDefaultSeatSettings(values: SeatSpinValues): SeatSettings {
  const definedValues: Partial<Record<SpinField, number>> = {};
  for (const { field } of LIMITED_SPIN_OPTIONS) {
    if (values[field] !== undefined) definedValues[field] = values[field];
  }
  return { kind: "engine", ...definedValues };
}

export function effectiveOptionLimit(
  engine: EngineMetadata,
  option: LimitedSpinOption,
): number | undefined {
  const engineLimit = option.engineLimitKey === undefined ? undefined : engine[option.engineLimitKey];
  if (option.engineLimitKey !== undefined && engineLimit === undefined) return undefined;
  const declaredOption = engine.options.find(
    (candidate) => candidate.name.toLowerCase() === option.name.toLowerCase(),
  );
  const declaredMax = declaredOption?.type === "spin"
    ? /(?:^| )max (\S+)(?: |$)/.exec(declaredOption.declaration)?.[1]
    : undefined;
  if (declaredMax === undefined) return engineLimit;
  const maximum = Number(declaredMax);
  if (!Number.isSafeInteger(maximum) || maximum < 1) {
    throw new Error(tr({
      ja: `${option.name}の宣言上限が不正です。`,
      en: `The declared maximum for ${option.name} is invalid.`,
    }));
  }
  return engineLimit === undefined ? maximum : Math.min(engineLimit, maximum);
}

export function effectiveSeatLimits(engine: EngineMetadata | undefined): SeatSpinValues {
  const limits: Partial<Record<SpinField, number>> = {};
  if (engine === undefined) return limits;
  for (const option of LIMITED_SPIN_OPTIONS) {
    const limit = effectiveOptionLimit(engine, option);
    if (limit !== undefined) limits[option.field] = limit;
  }
  return limits;
}

export function validateGameSettings(
  settings: GameSettings,
  limits: Readonly<Partial<Record<Seat, SeatSpinValues>>>,
): readonly SettingsValidationError[] {
  const errors: SettingsValidationError[] = [];

  try {
    parseRuleSet(settings.ruleSet);
  } catch (error) {
    if (!(error instanceof Error)) {
      throw error;
    }
    errors.push({ field: "ruleSet", message: error.message });
  }

  for (const seat of ["black", "white"] as const) {
    const seatSettings = settings.seats[seat];
    if (seatSettings.kind === "human") {
      continue;
    }
    const label = seatName(seat);
    if (settings.timeControl.kind === "movetime") {
      validatePositiveInteger(
        settings.timeControl.movetimeMs[seat],
        `${seat}.movetimeMs`,
        tr({ ja: `${label}のmovetime`, en: `${label}'s movetime` }),
        errors,
      );
    }
    for (const option of LIMITED_SPIN_OPTIONS) {
      const value = seatSettings[option.field];
      if (value === undefined) continue;
      const limit = limits[seat]?.[option.field];
      const field = `${seat}.${option.field}` as const;
      if (!Number.isSafeInteger(value) || value < 1) {
        errors.push({ field, message: tr({
          ja: `${label}の${option.name}は1以上の安全な整数で入力してください。`,
          en: `${label}'s ${option.name} must be a safe integer of at least 1.`,
        }) });
      } else if (limit === undefined) {
        errors.push({ field, message: tr({
          ja: `${label}の${option.limitLabel}が未取得です。`,
          en: `The ${option.limitLabel} for ${label} has not yet been received.`,
        }) });
      } else if (value > limit) {
        const unit = option.unit === "" ? "" : ` ${option.unit}`;
        errors.push({ field, message: tr({
          ja: `${label}の${option.name}は${limit}${unit}以下で入力してください。`,
          en: `${label}'s ${option.name} must be at most ${limit}${unit}.`,
        }) });
      }
    }
  }

  if (settings.timeControl.kind === "clock") {
    validateNonNegativeInteger(
      settings.timeControl.mainTimeMs,
      "mainTimeMs",
      tr({ ja: "持ち時間", en: "Main time" }),
      errors,
    );
    validateNonNegativeInteger(
      settings.timeControl.byoyomiMs,
      "byoyomiMs",
      tr({ ja: "秒読み", en: "Byoyomi" }),
      errors,
    );
    if (
      settings.timeControl.mainTimeMs === 0 &&
      settings.timeControl.byoyomiMs === 0
    ) {
      errors.push({
        field: "byoyomiMs",
        message: tr({
          ja: "持ち時間と秒読みの両方を0にすることはできません。",
          en: "Main time and byoyomi cannot both be zero.",
        }),
      });
    }
  }

  return errors;
}

function validateNonNegativeInteger(
  value: number,
  field: SettingsField,
  label: string,
  errors: SettingsValidationError[],
): void {
  if (!Number.isInteger(value) || value < 0) {
    errors.push({
      field,
      message: tr({ ja: `${label}は0以上の整数で入力してください。`, en: `${label} must be a non-negative integer.` }),
    });
  }
}

function validatePositiveInteger(
  value: number,
  field: SettingsField,
  label: string,
  errors: SettingsValidationError[],
): void {
  if (!Number.isInteger(value) || value <= 0) {
    errors.push({
      field,
      message: tr({ ja: `${label}は正の整数で入力してください。`, en: `${label} must be a positive integer.` }),
    });
  }
}

export function createSearchDisplay(): SearchDisplay {
  return { variations: [] };
}

export function createSearchInfoBySeat(): SearchInfoBySeat {
  return { black: createSearchDisplay(), white: createSearchDisplay() };
}

export function updateSearchInfo(
  current: SearchInfoBySeat,
  seat: Seat,
  update: SearchInfo,
): SearchInfoBySeat {
  return { ...current, [seat]: updateSearchDisplay(current[seat], update) };
}

export function updateSearchDisplay(current: SearchDisplay, update: SearchInfo): SearchDisplay {
  const { multipv: rank = 1, pv, score, ...metrics } = update;
  let variations = current.variations;
  if (pv !== undefined) {
    const row = { rank, score, pv };
    variations = rank === 1
      ? [row]
      : [...variations.filter((line) => line.rank !== rank), row].sort((a, b) => a.rank - b.rank);
  }
  return {
    ...current,
    ...metrics,
    ...(rank === 1 && score !== undefined ? { score } : {}),
    variations,
  };
}

export function createEvalGraphPoints(
  evals: readonly (string | undefined)[],
  firstSeat: Seat,
): readonly EvalGraphPoint[] {
  const points: EvalGraphPoint[] = [];
  for (const [index, score] of evals.entries()) {
    if (score === undefined) {
      continue;
    }
    const match = /^(cp|mate) ([+-]?\d+)$/.exec(score);
    if (match === null) {
      throw new Error(tr({ ja: `評価値の形式が不正です: ${score}`, en: `Invalid evaluation format: ${score}` }));
    }
    const kind = match[1];
    const scoreText = match[2];
    if (
      (kind !== "cp" && kind !== "mate") ||
      scoreText === undefined ||
      (kind === "cp" && scoreText.startsWith("+"))
    ) {
      throw new Error(tr({ ja: `評価値の形式が不正です: ${score}`, en: `Invalid evaluation format: ${score}` }));
    }
    const scoreValue = Number(scoreText);
    const seat = index % 2 === 0 ? firstSeat : firstSeat === "black" ? "white" : "black";
    if (kind === "mate") {
      if (scoreValue === 0 && !/^[+-]/.test(scoreText)) {
        continue;
      }
      let sign: 1 | -1 = scoreText.startsWith("-") ? -1 : 1;
      if (seat === "white") {
        sign = sign === 1 ? -1 : 1;
      }
      const magnitude = Math.abs(scoreValue);
      points.push({
        ply: index + 1,
        seat,
        kind,
        sign,
        value: magnitude === 0 ? 0 : sign * magnitude,
        display: `mate ${sign === 1 ? "+" : "-"}${evalScoreFormatter.format(magnitude)}`,
      });
      continue;
    }
    const normalizedScoreValue = seat === "black" ? scoreValue : -scoreValue;
    const signedScore = `${normalizedScoreValue >= 0 ? "+" : ""}${evalScoreFormatter.format(
      normalizedScoreValue,
    )}`;
    points.push({
      ply: index + 1,
      seat,
      kind,
      value: normalizedScoreValue,
      display: signedScore,
    });
  }
  return points;
}

export function getEvalGraphLimit(
  points: readonly EvalGraphPoint[],
): number {
  const maxCp = points.reduce(
    (maximum, point) =>
      point.kind === "cp" ? Math.max(maximum, Math.abs(point.value)) : maximum,
    0,
  );
  return Math.max(
    EVAL_GRAPH_MIN_LIMIT,
    Math.ceil(maxCp / EVAL_GRAPH_LIMIT_STEP) * EVAL_GRAPH_LIMIT_STEP,
  );
}

export function createEvalGraphSegments(
  points: readonly EvalGraphPoint[],
  totalPly: number,
  seat: Seat,
  limit: number,
  firstSeat: Seat,
): readonly (readonly EvalGraphDatum[])[] {
  const pointsByPly = new Map(points.map((point) => [point.ply, point]));
  const segments: EvalGraphDatum[][] = [];
  let segment: EvalGraphDatum[] = [];
  const firstPly = seat === firstSeat ? 1 : 2;
  for (let ply = firstPly; ply <= totalPly; ply += 2) {
    const point = pointsByPly.get(ply);
    if (point === undefined) {
      if (segment.length > 0) {
        segments.push(segment);
        segment = [];
      }
      continue;
    }
    const y =
      point.kind === "cp"
        ? point.value
        : point.sign * limit;
    segment.push({ x: ply, y });
  }
  if (segment.length > 0) {
    segments.push(segment);
  }
  return segments;
}

export function nearestEvalGraphPly(value: number, maxPly: number): number {
  return Math.max(0, Math.min(maxPly, Math.round(value)));
}

export function prependLoadedEvaluations(
  evals: readonly (string | undefined)[],
  loadedPlyCount: number,
): readonly (string | undefined)[] {
  return loadedPlyCount === 0
    ? evals
    : [...Array<undefined>(loadedPlyCount).fill(undefined), ...evals];
}

export function formatEvalGraphSelection(
  points: readonly EvalGraphPoint[],
  selectedPly: number,
): string {
  const point = points.find(({ ply }) => ply === selectedPly);
  return point === undefined
    ? tr({ ja: `${selectedPly}手目・評価値なし`, en: `Move ${selectedPly} · No evaluation` })
    : tr({
        ja: `${selectedPly}手目・${seatName(point.seat)}・${point.display}`,
        en: `Move ${selectedPly} · ${seatName(point.seat)} · ${point.display}`,
      });
}

export function createConnectionLogs(): ConnectionLogs {
  return { black: [], white: [] };
}

export function appendConnectionLog(
  current: ConnectionLogs,
  seat: Seat,
  entry: ConnectionLogEntry,
): ConnectionLogs {
  const updatedSeatLog = [...current[seat], entry];
  const retainedSeatLog = updatedSeatLog.slice(-MAX_CONNECTION_LOG_LINES);

  return {
    ...current,
    [seat]: retainedSeatLog,
  };
}

export function createKifuState(initialBoardSfen: string): KifuState {
  return {
    initialBoardSfen,
    loadedPlyCount: 0,
    entries: [],
    viewedPly: null,
  };
}

export function createKifuFromStartPosition(
  startPosition: StartPosition,
  boards: readonly string[],
): KifuState {
  const { baseSfen, moves } = startPosition;
  if (moves.length !== boards.length) {
    throw new Error(tr({
      ja: "読み込んだ着手と盤面の数が一致しません。",
      en: "The numbers of loaded moves and board positions do not match.",
    }));
  }
  const initial = createKifuState(baseSfen);
  if (moves.length === 0) return initial;
  return {
    ...initial,
    loadedPlyCount: moves.length,
    entries: boards.map((boardSfen, index) => ({ move: moves[index]!, boardSfen })),
  };
}

export function appendKifuEntry(
  current: KifuState,
  move: string,
  boardSfen: string,
): KifuState {
  return {
    ...current,
    entries: [...current.entries, { move, boardSfen }],
  };
}

export function getKifuFirstSeat(kifu: KifuState): Seat {
  const turn = kifu.initialBoardSfen.split(" ", 2)[1];
  if (turn !== "b" && turn !== "w") {
    throw new Error(tr({
      ja: `起点の手番が不正です: ${kifu.initialBoardSfen}`,
      en: `Invalid side to move for the start position: ${kifu.initialBoardSfen}`,
    }));
  }
  return turn === "b" ? "black" : "white";
}

export interface RecordedSearchView {
  /** 表示している通しの手数。 */
  readonly ply: number;
  readonly searchInfo: SearchInfoBySeat;
  /** 記録を表示している列の出典の通しの手数。対応する対局の手がない座席は持たない。 */
  readonly sourcePly: Readonly<Partial<Record<Seat, number>>>;
}

export function viewRecordedSearches(
  searches: readonly SearchDisplay[],
  kifu: KifuState,
): RecordedSearchView | undefined {
  const ply = kifu.viewedPly;
  if (ply === null) return undefined;

  const searchInfo: Record<Seat, SearchDisplay> = createSearchInfoBySeat();
  const sourcePly: Partial<Record<Seat, number>> = {};
  const firstSeat = getKifuFirstSeat(kifu);
  const secondSeat = firstSeat === "black" ? "white" : "black";
  for (let q = ply; q >= ply - 1 && q > kifu.loadedPlyCount; q -= 1) {
    const search = searches[q - kifu.loadedPlyCount - 1];
    if (search === undefined) {
      throw new Error(tr({ ja: `missing search record for ply ${q}`, en: `Missing search record for move ${q}.` }));
    }
    const seat = q % 2 === 1 ? firstSeat : secondSeat;
    searchInfo[seat] = search;
    sourcePly[seat] = q;
  }
  return { ply, searchInfo, sourcePly };
}

export function viewKifuPly(current: KifuState, ply: number): KifuState {
  if (!Number.isInteger(ply) || ply < 0 || ply > current.entries.length) {
    throw new RangeError(`ply must be between 0 and ${current.entries.length}`);
  }

  return { ...current, viewedPly: ply };
}

export function viewLivePosition(current: KifuState): KifuState {
  return { ...current, viewedPly: null };
}

export function viewPreviousPosition(current: KifuState): KifuState {
  const displayedPly = getDisplayedPly(current);
  return displayedPly === 0 ? current : viewKifuPly(current, displayedPly - 1);
}

export function viewNextPosition(current: KifuState): KifuState {
  if (current.viewedPly === null) {
    return current;
  }

  const nextPly = current.viewedPly + 1;
  return nextPly > current.entries.length
    ? viewLivePosition(current)
    : viewKifuPly(current, nextPly);
}

export function getDisplayedPly(current: KifuState): number {
  return current.viewedPly ?? current.entries.length;
}

export function getDisplayedBoardSfen(current: KifuState): string {
  const displayedPly = getDisplayedPly(current);
  if (displayedPly === 0) {
    return current.initialBoardSfen;
  }

  const entry = current.entries[displayedPly - 1];
  if (entry === undefined) {
    throw new Error(tr({
      ja: `missing board snapshot for ply ${displayedPly}`,
      en: `Missing board snapshot for move ${displayedPly}.`,
    }));
  }

  return entry.boardSfen;
}

export function getDisplayedLastMove(current: KifuState): string | undefined {
  const displayedPly = getDisplayedPly(current);
  return displayedPly === 0 ? undefined : current.entries[displayedPly - 1]?.move;
}

export function isViewingLivePosition(current: KifuState): boolean {
  return current.viewedPly === null;
}

export function flipBoardOrientation(
  orientation: BoardOrientation,
): BoardOrientation {
  return orientation === "black" ? "white" : "black";
}

export function formatPositionCommand(startPosition: StartPosition, moves: readonly string[]): string {
  let command = formatPositionBase(startPosition.baseSfen);
  if (startPosition.moves.length > 0) {
    command += ` moves ${startPosition.moves.join(" ")}`;
  }
  if (moves.length > 0) {
    command += `${startPosition.moves.length > 0 ? " " : " moves "}${moves.join(" ")}`;
  }
  return command;
}

export function formatGoCommand(
  timeControl: TimeControl,
  seat: Seat,
  mainMs: Readonly<Record<Seat, number>> | undefined,
): string {
  if (timeControl.kind === "movetime") {
    return `go movetime ${timeControl.movetimeMs[seat]}`;
  }
  if (mainMs === undefined) {
    throw new Error(tr({ ja: "clock main time is required", en: "Main time is required for the clock." }));
  }
  return `go btime ${mainMs.black} wtime ${mainMs.white} byoyomi ${timeControl.byoyomiMs}`;
}

export function formatClockTime(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1_000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function describeClock(
  clock: ClockSnapshot,
  now: number,
): Readonly<Record<Seat, { readonly main: string; readonly byoyomi: string }>> {
  const describeSeat = (seat: Seat) => {
    const running = clock.running?.seat === seat;
    const elapsed = running ? now - clock.running.startedAt : 0;
    const mainMs = Math.max(0, clock.mainMs[seat] - elapsed);
    const byoyomiMs =
      elapsed <= clock.mainMs[seat]
        ? clock.byoyomiMs
        : Math.max(0, clock.mainMs[seat] + clock.byoyomiMs - elapsed);
    return {
      main: formatClockTime(mainMs),
      byoyomi: String(Math.ceil(byoyomiMs / 1_000)),
    };
  };

  return { black: describeSeat("black"), white: describeSeat("white") };
}

export function formatGameCopyText(data: GameCopyData): string {
  return [
    `RuleSet: ${data.ruleSet}`,
    `${seatName("black")}: ${data.engineNames.black}`,
    `${seatName("white")}: ${data.engineNames.white}`,
    tr({
      ja: `結果: ${data.summary.termination?.result ?? data.summary.heading}`,
      en: `Result: ${data.summary.termination?.result ?? data.summary.heading}`,
    }),
    tr({
      ja: `終局理由: ${data.summary.termination?.reason ?? "未確定"}`,
      en: `Reason: ${data.summary.termination?.reason ?? "Undecided"}`,
    }),
    formatPositionCommand(data.startPosition, data.moves),
  ].join("\n");
}
