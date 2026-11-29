import type { GameSummary } from "./game-summary";
import type { StartPosition } from "./start-position";

export const SEATS = ["black", "white"] as const;

export type Seat = (typeof SEATS)[number];

export type BoardOrientation = Seat;

export type TimeControl =
  | {
      readonly kind: "movetime";
      readonly movetimeMs: Readonly<Record<Seat, number>>;
    }
  | {
      readonly kind: "clock";
      readonly mainTimeMs: number;
      readonly byoyomiMs: number;
    };

export type SpinField = "usiHash" | "multiPv";
export type SeatSpinValues = Readonly<Partial<Record<SpinField, number>>>;

export type SeatSettings =
  | {
      readonly kind: "engine";
      readonly usiHash?: number;
      readonly multiPv?: number;
      readonly ponder?: boolean;
    }
  | { readonly kind: "human" };

export interface GameSettings {
  readonly ruleSet: string;
  readonly startPosition: StartPosition;
  readonly seats: Readonly<Record<Seat, SeatSettings>>;
  readonly timeControl: TimeControl;
}

export type SettingsField =
  | "ruleSet"
  | "startPosition"
  | "black.movetimeMs"
  | "black.usiHash"
  | "black.multiPv"
  | "white.movetimeMs"
  | "white.usiHash"
  | "white.multiPv"
  | "mainTimeMs"
  | "byoyomiMs";

export interface SettingsValidationError {
  readonly field: SettingsField;
  readonly message: string;
}

interface SearchMetrics {
  readonly depth?: number;
  readonly score?: string;
  readonly nodes?: number;
  readonly nps?: number;
}

export interface SearchInfo extends SearchMetrics {
  readonly multipv?: number;
  readonly pv?: string;
}

export interface SearchDisplay extends SearchMetrics {
  readonly variations: readonly {
    readonly rank: number;
    readonly score?: string;
    readonly pv: string;
  }[];
}

export type SearchInfoBySeat = Readonly<Record<Seat, SearchDisplay>>;

export type LogDirection = "sent" | "received" | "system";

export interface ConnectionLogEntry {
  readonly direction: LogDirection;
  readonly line: string;
}

export type ConnectionLogs = Readonly<
  Record<Seat, readonly ConnectionLogEntry[]>
>;

export interface KifuEntry {
  readonly move: string;
  readonly boardSfen: string;
}

export interface KifuState {
  readonly initialBoardSfen: string;
  readonly loadedPlyCount: number;
  readonly entries: readonly KifuEntry[];
  /** `null` means that the live position follows the latest entry. */
  readonly viewedPly: number | null;
}

export interface GameCopyData {
  readonly ruleSet: string;
  readonly startPosition: StartPosition;
  readonly engineNames: Readonly<Record<Seat, string>>;
  readonly summary: GameSummary;
  readonly moves: readonly string[];
}
