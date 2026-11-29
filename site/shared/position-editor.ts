import { Shogiground } from "shogiground";
import type { Color, MouchEvent, Piece } from "shogiground/types";

import { chuRoleFromForsyth, chuRoleToForsyth } from "./board";
import { queryElement } from "./dom";
import type { fetchPositionPreview } from "./position-preview";
import {
  INITIAL_START_POSITION,
  formatStartPosition,
  missingRoyalSeats,
  normalizeExtendedSfen,
  parseStartPosition,
  replaceSfenBoard,
  replaceSfenTurn,
} from "./start-position";
import type { StartPosition } from "./start-position";
import type { BoardOrientation } from "./types";

export interface PositionDraft {
  readonly startPosition: StartPosition;
  readonly boardSfen: string;
  readonly boards: readonly string[];
}

export interface PositionEditorOptions {
  readonly initial: PositionDraft;
  readonly orientation: BoardOrientation;
  readonly rules: string;
  readonly preview: typeof fetchPositionPreview;
  readonly finish: (result?: PositionDraft) => void;
}

export interface PositionEditor {
  toggleOrientation(): void;
}

const PIECE_GROUPS = [
  { label: "成っていない駒", pieces: {
    l: "香車", f: "猛豹", c: "銅将", s: "銀将", g: "金将", k: "王将", e: "醉象",
    a: "反車", b: "角行", t: "盲虎", o: "麒麟", x: "鳳凰", m: "横行", v: "竪行",
    r: "飛車", h: "龍馬", d: "龍王", n: "獅子", q: "奔王", p: "歩兵", i: "仲人",
  } },
  { label: "成った駒", pieces: {
    "+l": "白駒（成香）", "+f": "角行（成猛豹）", "+c": "横行（成銅）",
    "+s": "竪行（成銀）", "+g": "飛車（成金）", "+e": "太子", "+a": "鯨鯢（成反車）",
    "+b": "龍馬（成角）", "+t": "飛鹿（成盲虎）", "+o": "獅子（成麒麟）",
    "+x": "奔王（成鳳凰）", "+m": "奔猪（成横行）", "+v": "飛牛（成竪行）",
    "+r": "龍王（成飛）", "+h": "角鷹（成龍馬）", "+d": "飛鷲（成龍王）",
    "+p": "金将（と金）", "+i": "醉象（成仲人）",
  } },
];

const EMPTY_BOARD = Array(12).fill("12").join("/");

function pieceBoxTemplate(color: Color): string {
  const seat = color === "sente" ? "先手" : "後手";
  return `
    <div class="position-piece-box sg-wrap" role="group" aria-label="${seat}の駒箱" data-color="${color}">
      ${PIECE_GROUPS.map(({ label, pieces }) => `
        <div class="position-piece-group" role="group" aria-label="${label}">
          ${Object.entries(pieces).map(([letter, name]) => `
            <button type="button" data-piece="${letter}" aria-pressed="false"
              aria-label="${seat}の${letter === "k" && color === "gote" ? "玉将" : name}"
              title="${letter === "k" && color === "gote" ? "玉将" : name}">
              <piece class="${chuRoleFromForsyth(letter)} ${color}" aria-hidden="true"></piece>
            </button>`).join("")}
        </div>`).join("")}
    </div>`;
}

function boardField(sfen: string): string {
  return sfen.slice(0, sfen.indexOf(" "));
}

export function createPositionEditor(
  container: HTMLElement,
  { initial, orientation, rules, preview, finish }: PositionEditorOptions,
): PositionEditor {
  container.innerHTML = `
    <div class="position-editor">
      ${pieceBoxTemplate("gote")}
      <div class="board-stage position-editor-stage">
        <div id="position-editor-board" aria-label="編集用の盤面"></div>
      </div>
      ${pieceBoxTemplate("sente")}
      <div class="position-editor-actions" role="group" aria-label="盤面編集の道具">
        <button type="button" class="secondary-button" id="position-editor-move" aria-pressed="true">移動</button>
        <button type="button" class="secondary-button" id="position-editor-erase" aria-pressed="false">消去</button>
      </div>
      <label class="field position-editor-turn">
        <span>手番</span>
        <select id="position-editor-turn">
          <option value="b">先手番</option>
          <option value="w">後手番</option>
        </select>
      </label>
      <label class="field">
        <span>開始指定（拡張SFENまたはpositionコマンド）</span>
        <textarea id="position-editor-source" rows="1" wrap="off" spellcheck="false"
          aria-describedby="position-editor-error"></textarea>
      </label>
      <small id="position-editor-error" class="field-error" role="alert"></small>
      <div class="position-editor-actions">
        <button type="button" class="secondary-button" id="position-editor-initial">初期局面</button>
        <button type="button" class="secondary-button" id="position-editor-clear">全消去</button>
        <button type="button" class="primary-button" id="position-editor-apply">適用</button>
        <button type="button" class="secondary-button" id="position-editor-cancel">取消</button>
      </div>
    </div>`;
  const board = queryElement<HTMLElement>("#position-editor-board", container);
  const boardStage = queryElement<HTMLElement>(".position-editor-stage", container);
  const senteBox = queryElement<HTMLElement>('[data-color="sente"]', container);
  const goteBox = queryElement<HTMLElement>('[data-color="gote"]', container);
  const source = queryElement<HTMLTextAreaElement>("#position-editor-source", container);
  const turn = queryElement<HTMLSelectElement>("#position-editor-turn", container);
  const move = queryElement<HTMLButtonElement>("#position-editor-move", container);
  const erase = queryElement<HTMLButtonElement>("#position-editor-erase", container);
  const apply = queryElement<HTMLButtonElement>("#position-editor-apply", container);
  const error = queryElement<HTMLElement>("#position-editor-error", container);
  let draft = initial;
  let confirmed = true;
  let inputError = "";
  let revision = 0;
  let closed = false;
  let selected = move;
  let selectedPiece: Piece | undefined;

  const api = Shogiground({
    sfen: { board: boardField(draft.boardSfen) },
    orientation: orientation === "black" ? "sente" : "gote",
    coordinates: { enabled: true, files: "numeric", ranks: "engine" },
    forsyth: { fromForsyth: chuRoleFromForsyth, toForsyth: chuRoleToForsyth },
    activeColor: "both",
    movable: { free: true, showDests: false },
    droppable: { free: true, showDests: false },
    draggable: { deleteOnDropOff: true },
    selectable: { enabled: true },
    premovable: { enabled: false },
    predroppable: { enabled: false },
    animation: { enabled: false },
    drawable: { enabled: false, visible: false },
    highlight: { lastDests: false },
    disableContextMenu: true,
    events: {
      change(): void {
        if (closed) return;
        syncBoard();
        restorePieceSelection();
      },
    },
  }, { board });

  function placePieceBoxes(): void {
    const senteBelow = api.state.orientation === "sente";
    boardStage.before(senteBelow ? goteBox : senteBox);
    boardStage.after(senteBelow ? senteBox : goteBox);
    for (const box of [senteBox, goteBox]) {
      box.classList.toggle("orientation-sente", senteBelow);
      box.classList.toggle("orientation-gote", !senteBelow);
    }
  }

  function restorePieceSelection(): void {
    // change is deferred by Shogiground; use the current tool, not the one at the time of the move.
    if (selectedPiece !== undefined && api.state.selectedPiece === undefined) {
      api.selectPiece(selectedPiece, true, true);
    }
  }

  function selectTool(button: HTMLButtonElement, piece?: Piece): void {
    if (selected !== button) {
      selected.setAttribute("aria-pressed", "false");
      selected = button;
      selected.setAttribute("aria-pressed", "true");
      selectedPiece = piece;
      api.cancelMoveOrDrop();
      api.set({
        draggable: { deleteOnDropOff: selected === move },
        selectable: { deleteOnTouch: selected === erase },
      });
    }
    restorePieceSelection();
  }

  function renderStatus(): void {
    const missing = missingRoyalSeats(draft.boardSfen);
    apply.disabled = !confirmed || missing.length > 0;
    const seats = missing.map((seat) => seat === "black" ? "先手" : "後手");
    error.textContent = inputError || (seats.length === 0 ? "" : `${seats.join("と")}の王駒がありません。`);
  }

  function setDraft(next: PositionDraft): void {
    draft = next;
    confirmed = true;
    inputError = "";
    turn.value = draft.boardSfen.split(" ", 2)[1]!;
    renderStatus();
  }

  function showBoard(sfen: string): void {
    api.cancelMoveOrDrop();
    api.set({ sfen: { board: boardField(sfen) } });
    restorePieceSelection();
  }

  function setPositionOnly(sfen: string): void {
    revision += 1;
    setDraft({ startPosition: { baseSfen: sfen, moves: [] }, boardSfen: sfen, boards: [] });
    source.value = sfen;
  }

  function syncBoard(): void {
    const boardSfen = api.getBoardSfen();
    if (boardSfen !== boardField(draft.boardSfen)) {
      setPositionOnly(replaceSfenBoard(draft.boardSfen, boardSfen));
    }
  }

  function isCurrent(request: number): boolean {
    if (closed) return false;
    // A board edit can precede the timer that delivers its change event.
    syncBoard();
    return request === revision;
  }

  async function readSource(): Promise<void> {
    const text = source.value;
    syncBoard();
    if (source.value !== text) source.value = text;
    const request = ++revision;
    confirmed = false;
    inputError = "";
    let startPosition: StartPosition;
    try {
      startPosition = parseStartPosition(text);
    } catch (cause: unknown) {
      inputError = cause instanceof Error ? cause.message : String(cause);
      renderStatus();
      return;
    }
    if (startPosition.moves.length === 0) {
      showBoard(startPosition.baseSfen);
      setDraft({ startPosition, boardSfen: startPosition.baseSfen, boards: [] });
      return;
    }
    if (rules === "") {
      inputError = "着手列つきの開始指定には規則の選択が必要です。";
      renderStatus();
      return;
    }
    renderStatus();
    let next: PositionDraft;
    try {
      const { sfen, boards } = await preview(startPosition.baseSfen, startPosition.moves, rules);
      next = { startPosition, boardSfen: normalizeExtendedSfen(sfen), boards };
    } catch (cause: unknown) {
      if (isCurrent(request)) {
        inputError = cause instanceof Error ? cause.message : String(cause);
        renderStatus();
      }
      return;
    }
    if (!isCurrent(request)) return;
    showBoard(next.boardSfen);
    setDraft(next);
  }

  function end(result?: PositionDraft): void {
    closed = true;
    api.destroy();
    container.replaceChildren();
    if (result === undefined) finish();
    else finish(result);
  }

  for (const [color, box] of [["sente", senteBox], ["gote", goteBox]] as const) {
    for (const button of box.querySelectorAll<HTMLButtonElement>("button[data-piece]")) {
      const role = chuRoleFromForsyth(button.dataset.piece!);
      if (role === undefined) throw new Error(`駒箱に不明な駒があります: ${button.dataset.piece}`);
      const piece: Piece = { role, color };
      button.addEventListener("click", () => selectTool(button, piece));
      function startDrag(event: MouchEvent): void {
        if ((event.button !== undefined && event.button !== 0) || (event.touches && event.touches.length !== 1)) return;
        if (event.touches && event.cancelable) event.preventDefault();
        selectTool(button, piece);
        api.dragNewPiece(piece, event, true);
      }
      button.addEventListener("mousedown", startDrag);
      button.addEventListener("touchstart", startDrag, { passive: false });
    }
  }
  move.addEventListener("click", () => selectTool(move));
  erase.addEventListener("click", () => selectTool(erase));
  source.addEventListener("input", () => void readSource());
  turn.addEventListener("change", () => {
    const value = turn.value;
    if (value !== "b" && value !== "w") throw new Error(`手番が不正です: ${value}`);
    setPositionOnly(replaceSfenTurn(replaceSfenBoard(draft.boardSfen, api.getBoardSfen()), value));
  });
  queryElement<HTMLButtonElement>("#position-editor-initial", container).addEventListener("click", () => {
    showBoard(INITIAL_START_POSITION.baseSfen);
    setPositionOnly(INITIAL_START_POSITION.baseSfen);
  });
  queryElement<HTMLButtonElement>("#position-editor-clear", container).addEventListener("click", () => {
    const sfen = replaceSfenBoard(draft.boardSfen, EMPTY_BOARD);
    showBoard(sfen);
    setPositionOnly(sfen);
  });
  apply.addEventListener("click", () => {
    syncBoard();
    if (!apply.disabled) end(draft);
  });
  queryElement<HTMLButtonElement>("#position-editor-cancel", container).addEventListener("click", () => end());

  placePieceBoxes();
  source.value = formatStartPosition(draft.startPosition);
  setDraft(draft);

  return {
    toggleOrientation(): void {
      api.toggleOrientation();
      placePieceBoxes();
      restorePieceSelection();
    },
  };
}
