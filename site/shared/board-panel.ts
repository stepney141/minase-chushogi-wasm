import { createBoardView } from "./board";
import { queryElement } from "./dom";
import { createPositionEditor } from "./position-editor";
import type { PositionEditor, PositionEditorOptions } from "./position-editor";
import { flipBoardOrientation, getDisplayedPly, isViewingLivePosition } from "./state";
import type { BoardInputHandlers, BoardView } from "./board";
import type { BoardOrientation, KifuState } from "./types";

export interface BoardPanel {
  readonly boardView: BoardView;
  bindBoardControls(): void;
  setOrientation(orientation: BoardOrientation): void;
  editPosition(options: Omit<PositionEditorOptions, "orientation">): void;
  setPosition(sfen: string, lastMove?: string): void;
  render(kifu: KifuState): void;
}

export function boardPanelTemplate(): string {
  return `
      <section class="board-panel" aria-labelledby="board-heading">
        <div class="section-heading compact-heading">
          <div>
            <p class="section-kicker">盤面</p>
            <h2 id="board-heading">中将棋 12×12</h2>
          </div>
          <button id="flip-board" class="secondary-button" type="button">盤を反転</button>
        </div>
        <div id="game-board-stage" class="board-stage">
          <div id="board" aria-label="中将棋の盤面"></div>
        </div>
        <div id="position-editor-slot" hidden></div>
        <div class="position-strip">
          <span id="position-label">現在局面</span>
          <span id="position-ply" class="numeric">0手目</span>
        </div>
      </section>
  `;
}

export function createBoardPanel(
  root: ParentNode,
  initialSfen: string,
  orientation: BoardOrientation,
  input?: BoardInputHandlers,
): BoardPanel {
  const flipButton = queryElement<HTMLButtonElement>("#flip-board", root);
  const positionLabel = queryElement<HTMLElement>("#position-label", root);
  const positionPly = queryElement<HTMLElement>("#position-ply", root);
  const gameStage = queryElement<HTMLElement>("#game-board-stage", root);
  const editorSlot = queryElement<HTMLElement>("#position-editor-slot", root);
  let editor: PositionEditor | undefined;
  let currentOrientation = orientation;
  const boardView = createBoardView(
    queryElement<HTMLElement>("#board", root),
    initialSfen,
    orientation,
    input,
  );

  function setOrientation(next: BoardOrientation): void {
    if (next === currentOrientation) return;
    currentOrientation = next;
    boardView.toggleOrientation();
    editor?.toggleOrientation();
    flipButton.textContent = next === "black" ? "盤を反転" : "先手を手前に戻す";
  }

  flipButton.textContent = orientation === "black" ? "盤を反転" : "先手を手前に戻す";
  return {
    boardView,
    bindBoardControls(): void {
      flipButton.addEventListener("click", () => setOrientation(flipBoardOrientation(currentOrientation)));
    },
    setOrientation,
    editPosition(options): void {
      gameStage.hidden = true;
      editorSlot.hidden = false;
      editor = createPositionEditor(editorSlot, {
        ...options,
        orientation: currentOrientation,
        finish(result): void {
          editor = undefined;
          editorSlot.hidden = true;
          gameStage.hidden = false;
          options.finish(result);
        },
      });
    },
    setPosition(sfen, lastMove): void {
      boardView.setPosition(sfen, lastMove);
    },
    render(kifu): void {
      positionPly.hidden = editor !== undefined;
      if (editor !== undefined) {
        positionLabel.textContent = "開始局面を編集中";
        return;
      }
      positionPly.textContent = `${getDisplayedPly(kifu)}手目`;
      positionLabel.textContent = isViewingLivePosition(kifu)
        ? "現在局面"
        : "過去局面を閲覧中です。棋譜の『現在局面』で戻れます。";
    },
  };
}
