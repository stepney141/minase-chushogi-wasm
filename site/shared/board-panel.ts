import { createBoardView, type BoardInputHandlers, type BoardView, type DestinationQuery } from "@stepney141/minase-chushogi-ui/board";
import { queryElement } from "@stepney141/minase-chushogi-ui/dom";
import { seatName, tr } from "@stepney141/minase-chushogi-ui/i18n";
import type { BoardOrientation } from "@stepney141/minase-chushogi-ui/seat";
import { createPositionEditor } from "./position-editor";
import type { PositionEditor, PositionEditorOptions } from "./position-editor";
import { flipBoardOrientation, getDisplayedPly, isViewingLivePosition } from "./state";
import type { KifuState } from "./types";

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
            <p class="section-kicker">${tr({ ja: "盤面", en: "Board" })}</p>
            <h2 id="board-heading">${tr({ ja: "中将棋 12×12", en: "Chu shogi 12×12" })}</h2>
          </div>
          <button id="flip-board" class="secondary-button" type="button">${tr({ ja: "盤を反転", en: "Flip board" })}</button>
        </div>
        <div id="game-board-stage" class="board-stage">
          <div id="board" aria-label="${tr({ ja: "中将棋の盤面", en: "Chu shogi board" })}"></div>
        </div>
        <div id="position-editor-slot" hidden></div>
        <div class="position-strip">
          <span id="position-label">${tr({ ja: "現在局面", en: "Current position" })}</span>
          <span id="position-ply" class="numeric">${tr({ ja: "0手目", en: "Move 0" })}</span>
        </div>
      </section>
  `;
}

export function createBoardPanel(
  root: ParentNode,
  initialSfen: string,
  orientation: BoardOrientation,
  queryDestinations: DestinationQuery,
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
    queryDestinations,
    input,
  );

  function setOrientation(next: BoardOrientation): void {
    if (next === currentOrientation) return;
    currentOrientation = next;
    boardView.toggleOrientation();
    editor?.toggleOrientation();
    flipButton.textContent = next === "black"
      ? tr({ ja: "盤を反転", en: "Flip board" })
      : tr({ ja: `${seatName("black")}を手前に戻す`, en: `Put ${seatName("black")} back at the bottom` });
  }

  flipButton.textContent = orientation === "black"
    ? tr({ ja: "盤を反転", en: "Flip board" })
    : tr({ ja: `${seatName("black")}を手前に戻す`, en: `Put ${seatName("black")} back at the bottom` });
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
        positionLabel.textContent = tr({ ja: "開始局面を編集中", en: "Editing the start position" });
        return;
      }
      const ply = getDisplayedPly(kifu);
      positionPly.textContent = tr({ ja: `${ply}手目`, en: `Move ${ply}` });
      positionLabel.textContent = isViewingLivePosition(kifu)
        ? tr({ ja: "現在局面", en: "Current position" })
        : tr({
          ja: "過去局面を閲覧中です。棋譜の『現在局面』で戻れます。",
          en: "Viewing a past position. Select “Current position” in Moves to return.",
        });
    },
  };
}
