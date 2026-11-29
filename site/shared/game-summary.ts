import type { GameSnapshot } from "./game";

export interface GameSummary {
  readonly heading: string;
  readonly termination?: { readonly result: string; readonly reason: string };
}

export function describeGame(snapshot: GameSnapshot | undefined): GameSummary {
  if (snapshot?.phase === "stopped") {
    return {
      heading: "異常停止",
      termination: {
        result: "異常停止",
        reason: snapshot.terminationReason ?? "不明",
      },
    };
  }
  if (snapshot?.outcome?.kind === "cancelled") {
    return {
      heading: "中止",
      termination: { result: "中止", reason: snapshot.outcome.reason },
    };
  }
  if (snapshot?.outcome?.kind === "win") {
    return {
      heading: "対局終了",
      termination: {
        result: snapshot.outcome.winner === "black" ? "先手勝ち" : "後手勝ち",
        reason: snapshot.outcome.reason,
      },
    };
  }
  if (snapshot?.outcome?.kind === "draw") {
    return {
      heading: "対局終了",
      termination: { result: "引き分け", reason: snapshot.outcome.reason },
    };
  }
  if (snapshot === undefined) return { heading: "対局前" };
  switch (snapshot.phase) {
    case "idle":
      return { heading: "対局前" };
    case "handshake":
      return { heading: "エンジン接続中" };
    case "ready":
      return { heading: "開始可能" };
    case "starting":
      return { heading: "対局準備中" };
    case "playing":
      return { heading: "対局中" };
    case "finished":
      return { heading: "対局終了" };
  }
}

export function activityLabel(
  activity: NonNullable<GameSnapshot["turnActivity"]> | "pondering",
): string {
  switch (activity) {
    case "checking-position":
      return "局面確認中";
    case "awaiting-human-move":
      return "入力待ち";
    case "searching":
      return "思考中";
    case "pondering":
      return "先読み中";
  }
}
