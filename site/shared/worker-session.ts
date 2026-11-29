import config from "../../engine-config.json";
import type { EngineRequest, EngineResponse, Evaluation } from "../../crates/engine/web/protocol";
import { GameController } from "./game";
import type { GameSnapshot } from "./game";
import { appendConnectionLog, createConnectionLogs } from "./state";
import type { ConnectionLogEntry, ConnectionLogs, SearchInfo, Seat } from "./types";

export interface WorkerSessionHandlers {
  changed(snapshot: GameSnapshot): void;
  searchInfo(seat: Seat, update: SearchInfo): void;
  connectionLogsChanged(logs: ConnectionLogs): void;
  connectionStateChanged(text: string, error: boolean): void;
}

export interface WorkerSession {
  readonly controller: GameController;
  close(): void;
}

export interface SessionWorker {
  postMessage(message: EngineRequest): void;
  onmessage: ((event: MessageEvent<EngineResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent) => void) | null;
  terminate(): void;
}

function createEngineWorker(): SessionWorker {
  return new Worker(new URL("../engine.worker.ts", import.meta.url), { type: "module" });
}

export function createWorkerSession(
  seat: Seat,
  evaluation: Evaluation,
  initialRules: string,
  handlers: WorkerSessionHandlers,
  now: () => number,
  createWorker: () => SessionWorker = createEngineWorker,
): WorkerSession {
  const worker = createWorker();
  let logs = createConnectionLogs();
  let closed = false;

  function log(direction: ConnectionLogEntry["direction"], line: string): void {
    logs = appendConnectionLog(logs, seat, { direction, line });
    handlers.connectionLogsChanged(logs);
  }

  function close(): void {
    if (closed) return;
    closed = true;
    worker.onmessage = worker.onerror = worker.onmessageerror = null;
    worker.terminate();
  }

  const controller = new GameController({
    send(_seat, line): void {
      if (closed) throw new Error("終了したWorkerにUSI行は送信できません。");
      worker.postMessage({ type: "line", line });
      log("sent", line);
    },
    changed(snapshot): void {
      if (snapshot.phase === "stopped") {
        close();
        if (snapshot.terminationReason !== undefined) {
          handlers.connectionStateChanged(snapshot.terminationReason.split("\n", 1)[0], true);
        }
      } else if (snapshot.phase === "ready") {
        handlers.connectionStateChanged("エンジン接続済み", false);
      }
      handlers.changed(snapshot);
    },
    searchInfo(seat, update): void {
      handlers.searchInfo(seat, update);
    },
    diagnostic(line): void {
      log("system", line);
    },
  }, seat, now);

  worker.onmessage = ({ data }): void => {
    if (closed) return;
    switch (data.type) {
      case "initialized":
        controller.engineStarted(seat, config.hashMaxMib, 1, initialRules);
        break;
      case "line":
        log("received", data.line);
        controller.receive(seat, data.line);
        break;
      case "error":
        controller.engineFailed(data.message);
        break;
      case "quit":
        controller.engineFailed("エンジンが終了しました。");
        break;
      case "memory":
      case "polls":
        controller.engineFailed(`Workerから予期しない通知を受信しました: ${data.type}`);
        break;
    }
  };
  worker.onerror = (event): void => {
    if (closed) return;
    event.preventDefault();
    controller.engineFailed(`エンジンの実行に失敗しました: ${event.message}`);
  };
  worker.onmessageerror = (): void => {
    if (!closed) controller.engineFailed("エンジンの応答を読み取れませんでした。");
  };
  handlers.connectionStateChanged("エンジンを読み込み中…", false);
  worker.postMessage({ type: "initialize", evaluation });
  return { controller, close };
}
