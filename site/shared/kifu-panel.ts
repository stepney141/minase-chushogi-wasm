import { queryElement } from "./dom";
import {
  getDisplayedPly,
  isViewingLivePosition,
  viewKifuPly,
  viewLivePosition,
  viewNextPosition,
  viewPreviousPosition,
} from "./state";
import type { KifuState } from "./types";

export interface KifuPanel {
  bindKifuControls(): void;
  render(kifu: KifuState, moves: readonly string[], resetScroll?: boolean): void;
}

interface KifuElements {
  readonly moveCount: HTMLElement;
  readonly list: HTMLDivElement;
  readonly first: HTMLButtonElement;
  readonly previous: HTMLButtonElement;
  readonly next: HTMLButtonElement;
  readonly live: HTMLButtonElement;
}

export function kifuTemplate(): string {
  return `
        <section class="card kifu-card" aria-labelledby="kifu-heading">
          <div class="section-heading compact-heading">
            <div>
              <p class="section-kicker">USI着手列</p>
              <h2 id="kifu-heading">棋譜</h2>
            </div>
            <span id="move-count" class="count-badge numeric">0手</span>
          </div>
          <div id="kifu-list" class="kifu-list"></div>
          <nav class="position-navigation" aria-label="過去局面の移動">
            <button id="first-position" type="button">最初の局面</button>
            <button id="previous-position" type="button">1手戻る</button>
            <button id="next-position" type="button">1手進む</button>
            <button id="live-position" type="button">現在局面</button>
          </nav>
        </section>
  `;
}

export function createKifuPanel(
  root: ParentNode,
  getKifu: () => KifuState,
  navigateTo: (nextKifu: KifuState) => void,
): KifuPanel {
  const elements: KifuElements = {
    moveCount: queryElement<HTMLElement>("#move-count", root),
    list: queryElement<HTMLDivElement>("#kifu-list", root),
    first: queryElement<HTMLButtonElement>("#first-position", root),
    previous: queryElement<HTMLButtonElement>("#previous-position", root),
    next: queryElement<HTMLButtonElement>("#next-position", root),
    live: queryElement<HTMLButtonElement>("#live-position", root),
  };
  let previousDisplayedPly: number | undefined;
  return {
    bindKifuControls(): void {
      bindKifuControls(elements, getKifu, navigateTo);
    },
    render(kifu, moves, resetScroll = false): void {
      const displayedPly = getDisplayedPly(kifu);
      const reveal = resetScroll || displayedPly !== previousDisplayedPly;
      renderKifu(elements, kifu, moves, navigateTo, displayedPly, reveal);
      previousDisplayedPly = displayedPly;
    },
  };
}

export function bindKifuControls(
  elements: Pick<KifuElements, "first" | "previous" | "next" | "live">,
  getKifu: () => KifuState,
  navigateTo: (nextKifu: KifuState) => void,
): void {
  elements.first.addEventListener("click", () =>
    navigateTo(viewKifuPly(getKifu(), 0)),
  );
  elements.previous.addEventListener("click", () =>
    navigateTo(viewPreviousPosition(getKifu())),
  );
  elements.next.addEventListener("click", () =>
    navigateTo(viewNextPosition(getKifu())),
  );
  elements.live.addEventListener("click", () =>
    navigateTo(viewLivePosition(getKifu())),
  );
}

function renderKifu(
  elements: KifuElements,
  kifu: KifuState,
  moves: readonly string[],
  navigateTo: (nextKifu: KifuState) => void,
  displayedPly: number,
  reveal: boolean,
): void {
  const live = isViewingLivePosition(kifu);
  elements.moveCount.textContent = `${moves.length}手`;
  const scrollTop = elements.list.scrollTop;
  elements.list.replaceChildren();
  if (moves.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "対局開始前です。上部で対局設定を確認してください。";
    elements.list.append(empty);
  } else {
    for (const [index, move] of moves.entries()) {
      const ply = index + 1;
      const button = document.createElement("button");
      button.type = "button";
      button.className = ply === displayedPly && !live ? "selected" : "";
      button.innerHTML = `<span class="numeric">${ply}</span><code></code>` +
        (ply <= kifu.loadedPlyCount ? '<span class="kifu-loaded">読込</span>' : "");
      const code = button.querySelector("code");
      if (code === null) {
        throw new Error("棋譜ボタンのcode要素がありません。");
      }
      code.textContent = move;
      if (ply <= kifu.entries.length) {
        button.addEventListener("click", () =>
          navigateTo(viewKifuPly(kifu, ply)),
        );
      } else {
        button.disabled = true;
        button.title = "この手の盤面はstate応答前のため未取得です。";
      }
      elements.list.append(button);
    }
  }
  elements.list.scrollTop = scrollTop;
  if (reveal) revealKifuPly(elements.list, displayedPly);
  elements.first.disabled = displayedPly === 0;
  elements.previous.disabled = displayedPly === 0;
  elements.next.disabled = live;
  elements.live.disabled = live;
}

function revealKifuPly(list: HTMLDivElement, ply: number): void {
  if (ply === 0) {
    list.scrollTop = 0;
    return;
  }
  const row = list.children[ply - 1];
  if (row === undefined) throw new Error(`棋譜${ply}手目の行がありません。`);
  const bounds = row.getBoundingClientRect();
  const top = list.getBoundingClientRect().top + list.clientTop;
  const bottom = top + list.clientHeight;
  if (bounds.top < top) {
    list.scrollTop += bounds.top - top;
  } else if (bounds.bottom > bottom) {
    list.scrollTop += bounds.bottom - bottom;
  }
}
