import { queryElement } from "./dom";
import type { ConnectionLogEntry, ConnectionLogs, Seat } from "./types";

export interface ConnectionLogView {
  render(logs: ConnectionLogs): void;
}

export function logPanelTemplate(seats: readonly Seat[]): string {
  return `
    <details class="log-panel">
      <summary>
        <span><small>通信記録</small>接続ログ</span>
        <span id="log-count" class="numeric">${seats.map((seat) => `${seatLabel(seat)} 0行`).join(" / ")}</span>
      </summary>
      <div class="log-columns${seats.length === 1 ? " single-seat" : ""}">
        ${seats.map((seat) => logSeatTemplate(seat)).join("")}
      </div>
    </details>
  `;
}

function logSeatTemplate(seat: Seat): string {
  return `
        <section aria-labelledby="${seat}-log-heading">
          <h2 id="${seat}-log-heading">${seatLabel(seat)}エンジン</h2>
          <div id="${seat}-log" class="log-lines"></div>
        </section>`;
}

export function createConnectionLog(
  root: ParentNode,
  seats: readonly Seat[],
): ConnectionLogView {
  const count = queryElement<HTMLElement>("#log-count", root);
  const containers = new Map(
    seats.map((seat) => [
      seat,
      queryElement<HTMLDivElement>(`#${seat}-log`, root),
    ]),
  );
  return {
    render(logs): void {
      renderConnectionLogs(seats, containers, count, logs);
    },
  };
}

export function renderConnectionLogs(
  seats: readonly Seat[],
  containers: ReadonlyMap<Seat, HTMLDivElement>,
  count: HTMLElement,
  logs: ConnectionLogs,
): void {
  for (const seat of seats) {
    const container = containers.get(seat);
    if (container === undefined) {
      throw new Error(`${seat}の接続ログ欄がありません。`);
    }
    renderSeatLog(container, logs[seat]);
  }
  count.textContent = seats
    .map((seat) => `${seatLabel(seat)} ${logs[seat].length}行`)
    .join(" / ");
}

export function renderSeatLog(
  container: HTMLDivElement,
  entries: readonly ConnectionLogEntry[],
): void {
  container.replaceChildren();
  if (entries.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "接続後のエンジン通信を直近200行まで表示します。";
    container.append(empty);
    return;
  }
  for (const entry of entries) {
    const line = document.createElement("code");
    line.className = entry.direction;
    const prefix =
      entry.direction === "sent"
        ? "→"
        : entry.direction === "received"
          ? "←"
          : "!";
    line.textContent = `${prefix} ${entry.line}`;
    container.append(line);
  }
}

function seatLabel(seat: Seat): string {
  return seat === "black" ? "先手" : "後手";
}
