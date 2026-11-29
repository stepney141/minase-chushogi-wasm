import { queryElement } from "@stepney141/minase-chushogi-ui/dom";
import { seatName, tr } from "@stepney141/minase-chushogi-ui/i18n";
import { SEATS, type Seat } from "@stepney141/minase-chushogi-ui/seat";
import { formatStartPosition, isInitialStartPosition, type StartPosition } from "@stepney141/minase-chushogi-ui/start-position";
import type { TimeControl } from "@stepney141/minase-chushogi-ui/usi-commands";
import { createRuleSettings, ruleSettingsTemplate } from "./rule-settings";
import { DEFAULT_MOVETIME_MS, effectiveSeatLimits, LIMITED_SPIN_OPTIONS, validateGameSettings } from "./state";
import type { EngineAssignment } from "./engines";
import type { SeatInputs } from "./state";
import type { GameSnapshot } from "./game";
import type {
  GameSettings,
  SeatSettings,
  SeatSpinValues,
  SpinField,
  SettingsField,
} from "./types";

export interface SettingsPanelMode {
  readonly humanSeat: Seat;
  readonly engineNames: readonly string[];
  readonly assignment: EngineAssignment;
}

export interface SettingsPanel {
  bindEngineSelects(change: (seat: Seat, name: string) => void): void;
  readSeatInputs(): Partial<Record<Seat, SeatInputs>>;
  bindSettingsForm(getStartPosition: () => StartPosition, start: (settings: GameSettings) => void): void;
  bindStartPositionEditor(edit: (rules: string) => void): void;
  setStartPosition(position: StartPosition): void;
  setEditingPosition(editing: boolean): void;
  bindGameControls(stop: () => void): void;
  bindHumanControls(controls: {
    resign: () => void;
    changeHumanSeat: (seat: Seat) => void;
  }): void;
  initializeDeclaredSettings(settings: GameSettings): void;
  render(settings: GameSettings, snapshot: GameSnapshot | undefined): void;
  setStatus(value: string, error: boolean): void;
}

function engineSeatsFor(mode: SettingsPanelMode): readonly Seat[] {
  return [mode.humanSeat === "black" ? "white" : "black"];
}

export function settingsFieldsTemplate(mode: SettingsPanelMode): string {
  const engineSeats = engineSeatsFor(mode);
  return `
    <section class="settings-panel" aria-labelledby="settings-heading">
      <div class="section-heading">
        <div>
          <p class="section-kicker">${tr({ ja: "対局条件", en: "Game setup" })}</p>
          <h2 id="settings-heading">${tr({ ja: "設定", en: "Settings" })}</h2>
        </div>
        <p id="settings-status" class="inline-status" role="status"></p>
      </div>
      <form id="settings-form" class="settings-form" novalidate>
        ${ruleSettingsTemplate()}
        <fieldset class="field start-position-field">
          <legend>${tr({ ja: "開始局面", en: "Start position" })}</legend>
          <p id="start-position-summary"></p>
          <button id="edit-start-position" class="secondary-button" type="button"
            aria-describedby="start-position-history start-position-error">${tr({ ja: "開始局面を編集", en: "Edit start position" })}</button>
          <small id="start-position-error" class="field-error" role="alert"></small>
          <small id="start-position-history">${tr({
            ja: "拡張SFENだけで開始局面を指定すると、それ以前の履歴は引き継がれず、千日手の判定はその局面から数え始めます。",
            en: "If you use only extended SFEN to specify the start position, earlier moves are not carried over. Repetition counts start from that position.",
          })}</small>
        </fieldset>
        <fieldset class="field seat-field">
          <legend>${tr({ ja: "手番", en: "Your side" })}</legend>
          <div class="seat-options">
            ${SEATS.map((seat) => `<label><input type="radio" name="human-seat" value="${seat}"${seat === mode.humanSeat ? " checked" : ""}>${seatName(seat)}</label>`).join("")}
          </div>
        </fieldset>
        <div class="seat-blocks">
          ${engineSeats.map((seat) => `
          <fieldset class="seat-block">
            <legend>${seatName(seat)} (AI)</legend>
            <label class="field engine-field">
              <span>${tr({ ja: "評価関数", en: "Evaluation function" })}</span>
              <select id="${seat}-engine" class="engine-select" name="${seat}Engine"></select>
            </label>
            <div id="${seat}-seat-fields" class="seat-fields">
              ${movetimeFieldTemplate(seat)}
            </div>
          </fieldset>`).join("")}
        </div>
        <fieldset class="field time-settings">
          <legend>${tr({ ja: "時間方式", en: "Time control" })}</legend>
          <div class="seat-options">
            <label><input type="radio" name="timeMode" value="movetime" checked>${tr({ ja: "固定思考時間", en: "Fixed time per move" })}</label>
            <label><input type="radio" name="timeMode" value="clock">${tr({ ja: "持ち時間制", en: "Clock" })}</label>
          </div>
          <div id="clock-fields" hidden>
            <label class="field">
              <span>${tr({ ja: "持ち時間", en: "Main time" })} <b>${tr({ ja: "分", en: "minutes" })}</b></span>
              <input id="main-minutes" name="mainMinutes" type="number" min="0" step="1" inputmode="numeric" value="5" required>
              <small id="main-time-error" class="field-error"></small>
            </label>
            <label class="field">
              <span>${tr({ ja: "持ち時間", en: "Main time" })} <b>${tr({ ja: "秒", en: "seconds" })}</b></span>
              <input id="main-seconds" name="mainSeconds" type="number" min="0" step="1" inputmode="numeric" value="0" required>
              <small class="field-error"></small>
            </label>
            <label class="field">
              <span>${tr({ ja: "秒読み", en: "Byoyomi" })} <b>${tr({ ja: "秒", en: "seconds" })}</b></span>
              <input id="byoyomi-seconds" name="byoyomiSeconds" type="number" min="0" step="1" inputmode="numeric" value="10" required>
              <small id="byoyomi-error" class="field-error"></small>
            </label>
          </div>
        </fieldset>
        <div class="game-actions">
          <button id="start-game" class="primary-button" type="submit" disabled>${tr({ ja: "新規対局", en: "New game" })}</button>
          <button id="resign-game" class="secondary-button" type="button" disabled>${tr({ ja: "投了", en: "Resign" })}</button>
          <button id="stop-game" class="secondary-button" type="button" disabled>${tr({ ja: "中止", en: "Abort" })}</button>
        </div>
      </form>
    </section>
  `;
}

function movetimeFieldTemplate(seat: Seat): string {
  return `
        <label class="field movetime-field">
          <span>${tr({ ja: "思考時間", en: "Time per move" })} <b>ms</b></span>
          <input id="${seat}-movetime" name="${seat}Movetime" type="number" min="1" step="1" inputmode="numeric" value="1000" required>
          <small id="${seat}-movetime-error" class="field-error"></small>
        </label>`;
}

export function createSettingsPanel(
  root: ParentNode,
  mode: SettingsPanelMode,
): SettingsPanel {
  const engineSeats = engineSeatsFor(mode);
  for (const seat of engineSeats) {
    if (mode.assignment[seat] === undefined) {
      throw new Error(tr({
        ja: `${seat}のエンジン割り当てがありません。`,
        en: `No engine is assigned to ${seatName(seat)}.`,
      }));
    }
    const select = queryElement<HTMLSelectElement>(`#${seat}-engine`, root);
    for (const name of mode.engineNames) {
      select.add(new Option(name, name, false, name === mode.assignment[seat]));
    }
  }
  const form = queryElement<HTMLFormElement>("#settings-form", root);
  const status = queryElement<HTMLElement>("#settings-status", root);
  const startButton = queryElement<HTMLButtonElement>("#start-game", root);
  const stopButton = queryElement<HTMLButtonElement>("#stop-game", root);
  const editPositionButton = queryElement<HTMLButtonElement>("#edit-start-position", root);
  const positionSummary = queryElement<HTMLElement>("#start-position-summary", root);
  let limits: Partial<Record<Seat, SeatSpinValues>> = {};
  let canStart = false;
  let phase: GameSnapshot["phase"] | undefined;
  let editingPosition = false;
  const rules = createRuleSettings(root, () => {
    startButton.disabled = editingPosition || !canStart || rules.read() === "";
  });
  for (const radio of form.querySelectorAll<HTMLInputElement>(
    'input[name="timeMode"]',
  )) {
    radio.addEventListener("change", () => updateTimeFields(root));
  }

  function updateControls(): void {
    const canStop = phase === "starting" || phase === "playing";
    const locked = canStop || editingPosition;
    stopButton.disabled = !canStop || editingPosition;
    editPositionButton.disabled = locked;
    queryElement<HTMLButtonElement>("#resign-game", root).disabled = phase !== "playing" || editingPosition;
    for (const input of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, .engine-select")) {
      input.disabled = locked;
    }
    rules.render(locked);
    startButton.disabled = editingPosition || !canStart || rules.read() === "";
  }

  return {
    bindEngineSelects(change): void {
      for (const seat of engineSeats) {
        const select = queryElement<HTMLSelectElement>(`#${seat}-engine`, root);
        select.addEventListener("change", () => {
          if (!select.disabled) change(seat, select.value);
        });
      }
    },
    readSeatInputs(): Partial<Record<Seat, SeatInputs>> {
      const drafts: Partial<Record<Seat, SeatInputs>> = {};
      for (const seat of engineSeats) {
        const inputs: { movetimeMs: number; ponder?: boolean } & Partial<Record<SpinField, number>> = {
          movetimeMs: queryElement<HTMLInputElement>(`#${seat}-movetime`, root).valueAsNumber,
        };
        for (const option of LIMITED_SPIN_OPTIONS) {
          const input = root.querySelector<HTMLInputElement>(`#${seat}-${option.id}`);
          if (input !== null) inputs[option.field] = input.valueAsNumber;
        }
        const ponder = root.querySelector<HTMLInputElement>(`#${seat}-ponder`);
        if (ponder !== null) inputs.ponder = ponder.checked;
        drafts[seat] = inputs;
      }
      return drafts;
    },
    bindSettingsForm(getStartPosition, start): void {
      bindSettingsForm(
        form,
        root,
        engineSeats,
        () => limits,
        () => rules.read(),
        getStartPosition,
        () => editingPosition,
        start,
        status,
      );
    },
    bindStartPositionEditor(edit): void {
      editPositionButton.addEventListener("click", () => edit(rules.read()));
    },
    setStartPosition(position): void {
      positionSummary.textContent = isInitialStartPosition(position)
        ? tr({ ja: "初期局面", en: "Initial position" })
        : formatStartPosition(position);
      settingsErrorElement("startPosition", root).textContent = "";
    },
    setEditingPosition(editing): void {
      editingPosition = editing;
      updateControls();
      if (!editing) editPositionButton.focus({ preventScroll: true });
    },
    bindGameControls(stop): void {
      stopButton.addEventListener("click", stop);
    },
    bindHumanControls({ resign, changeHumanSeat }): void {
      queryElement<HTMLButtonElement>("#resign-game", root).addEventListener("click", resign);
      for (const radio of form.querySelectorAll<HTMLInputElement>('input[name="human-seat"]')) {
        radio.addEventListener("change", () => {
          if (radio.disabled || !radio.checked) return;
          const seat = radio.value;
          if (seat !== "black" && seat !== "white") {
            throw new Error(tr({ ja: `手番が不正です: ${seat}`, en: `Invalid side: ${seat}.` }));
          }
          changeHumanSeat(seat);
        });
      }
    },
    initializeDeclaredSettings(settings): void {
      rules.initialize(settings.ruleSet);
      initializeDeclaredSettings(root, settings, engineSeats);
    },
    render(settings, snapshot): void {
      limits = Object.fromEntries(engineSeats.map((seat) => [
        seat, effectiveSeatLimits(snapshot?.engines[seat]),
      ]));
      renderOptionalSettings(root, settings, engineSeats, limits);
      canStart =
        snapshot !== undefined &&
        engineSeats.every((seat) => snapshot.engines[seat].handshakeComplete) &&
        (snapshot.phase === "ready" || snapshot.phase === "finished");
      phase = snapshot?.phase;
      updateControls();
    },
    setStatus(value, error): void {
      status.textContent = value;
      status.classList.toggle("error", error);
    },
  };
}

function bindSettingsForm(
  form: HTMLFormElement,
  root: ParentNode,
  engineSeats: readonly Seat[],
  getLimits: () => Readonly<Partial<Record<Seat, SeatSpinValues>>>,
  readRuleSet: () => string,
  getStartPosition: () => StartPosition,
  isEditingPosition: () => boolean,
  start: (settings: GameSettings) => void,
  status: HTMLElement,
): void {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (isEditingPosition()) return;
    const seats: Record<Seat, SeatSettings> = {
      black: { kind: "human" },
      white: { kind: "human" },
    };
    for (const seat of engineSeats) {
      seats[seat] = readSeatSettings(seat, root);
    }
    const nextSettings: GameSettings = {
      ruleSet: readRuleSet(),
      startPosition: getStartPosition(),
      seats,
      timeControl: readTimeControl(root, engineSeats),
    };

    clearSettingsErrors(root);
    const errors = validateGameSettings(nextSettings, getLimits());
    if (errors.length > 0) {
      for (const error of errors) {
        settingsErrorElement(error.field, root).textContent = error.message;
      }
      status.textContent = tr({ ja: "入力内容を確認してください。", en: "Check the values you entered." });
      status.classList.toggle("error", true);
      return;
    }
    start(nextSettings);
  });
}

export function readSeatSettings(
  seat: Seat,
  root: ParentNode,
): Extract<SeatSettings, { readonly kind: "engine" }> {
  const seatSettings: { kind: "engine"; ponder?: boolean } & Partial<Record<SpinField, number>> = { kind: "engine" };
  for (const option of LIMITED_SPIN_OPTIONS) {
    const input = root.querySelector<HTMLInputElement>(`#${seat}-${option.id}`);
    if (input !== null) seatSettings[option.field] = input.valueAsNumber;
  }
  const ponder = root.querySelector<HTMLInputElement>(`#${seat}-ponder`);
  if (ponder !== null) seatSettings.ponder = ponder.checked;
  return seatSettings;
}

export function readTimeControl(
  root: ParentNode,
  engineSeats: readonly Seat[],
): TimeControl {
  const mode = queryElement<HTMLInputElement>(
    'input[name="timeMode"]:checked',
    root,
  ).value;
  if (mode === "movetime") {
    const movetimeMs: Record<Seat, number> = {
      black: DEFAULT_MOVETIME_MS,
      white: DEFAULT_MOVETIME_MS,
    };
    for (const seat of engineSeats) {
      movetimeMs[seat] = queryElement<HTMLInputElement>(
        `#${seat}-movetime`,
        root,
      ).valueAsNumber;
    }
    return { kind: "movetime", movetimeMs };
  }
  if (mode === "clock") {
    const minutes = queryElement<HTMLInputElement>(
      "#main-minutes",
      root,
    ).valueAsNumber;
    const seconds = queryElement<HTMLInputElement>(
      "#main-seconds",
      root,
    ).valueAsNumber;
    return {
      kind: "clock",
      mainTimeMs: minutes * 60_000 + seconds * 1_000,
      byoyomiMs:
        queryElement<HTMLInputElement>("#byoyomi-seconds", root)
          .valueAsNumber * 1_000,
    };
  }
  throw new Error(tr({ ja: `時間方式が不正です: ${mode}`, en: `Invalid time control: ${mode}.` }));
}

export function clearSettingsErrors(root: ParentNode): void {
  for (const selector of [
    "#rule-set-error",
    "#start-position-error",
    "#black-movetime-error",
    "#white-movetime-error",
    "#main-time-error",
    "#byoyomi-error",
    "#black-usi-hash-error",
    "#white-usi-hash-error",
    "#black-multipv-error",
    "#white-multipv-error",
  ]) {
    const element = root.querySelector<HTMLElement>(selector);
    if (element !== null) {
      element.textContent = "";
    }
  }
}

export function settingsErrorElement(
  field: SettingsField,
  root: ParentNode,
): HTMLElement {
  const selectors: Partial<Record<SettingsField, string>> = {
    ruleSet: "#rule-set-error",
    startPosition: "#start-position-error",
    "black.movetimeMs": "#black-movetime-error",
    "white.movetimeMs": "#white-movetime-error",
    mainTimeMs: "#main-time-error",
    byoyomiMs: "#byoyomi-error",
    "black.usiHash": "#black-usi-hash-error",
    "white.usiHash": "#white-usi-hash-error",
    "black.multiPv": "#black-multipv-error",
    "white.multiPv": "#white-multipv-error",
  };
  const selector = selectors[field];
  if (selector === undefined) {
    throw new Error(tr({
      ja: `未配置の設定エラー欄です: ${field}`,
      en: `Missing settings error field: ${field}.`,
    }));
  }
  return queryElement<HTMLElement>(selector, root);
}

export function renderOptionalSettings(
  root: ParentNode,
  settings: GameSettings,
  engineSeats: readonly Seat[],
  limits: Readonly<Partial<Record<Seat, SeatSpinValues>>>,
): void {
  for (const seat of engineSeats) {
    const container = queryElement<HTMLElement>(`#${seat}-seat-fields`, root);
    const seatSettings = settings.seats[seat];
    if (seatSettings.kind !== "engine") {
      throw new Error(tr({
        ja: `${seat}のエンジン設定がありません。`,
        en: `Missing engine settings for ${seatName(seat)}.`,
      }));
    }
    for (const option of LIMITED_SPIN_OPTIONS) {
      const value = seatSettings[option.field];
      if (value === undefined) continue;
      const limit = limits[seat]?.[option.field];
      const id = `${seat}-${option.id}`;
      const caption = limit === undefined
        ? tr({ ja: "上限を取得中", en: "Fetching maximum…" })
        : `${tr({ ja: `上限 ${limit}`, en: `Max ${limit}` })}${option.unit === "" ? "" : ` ${option.unit}`}`;
      const existing = container.querySelector<HTMLInputElement>(`#${id}`);
      if (existing !== null) {
        if (limit === undefined) existing.removeAttribute("max");
        else existing.max = String(limit);
        queryElement<HTMLElement>(`#${id}-limit`, container).textContent = caption;
        continue;
      }
      const label = document.createElement("label");
      label.className = "field";
      const unit = option.unit === "" ? "" : ` <b>${option.unit}</b>`;
      label.innerHTML = `<span>${option.name}${unit}</span>`;
      const input = document.createElement("input");
      input.id = id;
      input.type = "number";
      input.min = "1";
      input.step = "1";
      if (limit !== undefined) input.max = String(limit);
      input.value = String(value);
      const error = document.createElement("small");
      error.id = `${id}-error`;
      error.className = "field-error";
      const limitText = document.createElement("small");
      limitText.id = `${id}-limit`;
      limitText.textContent = caption;
      label.append(input, limitText, error);
      if (option.field === "multiPv") {
        const hint = document.createElement("small");
        hint.textContent = tr({
          ja: "2以上にすると、同じ持ち時間で読める深さが浅くなります。",
          en: "Setting MultiPV to 2 or more reduces search depth for the same amount of time.",
        });
        label.append(hint);
      }
      container.append(label);
    }
    if (seatSettings.ponder !== undefined && container.querySelector(`#${seat}-ponder`) === null) {
      const group = document.createElement("div");
      group.className = "seat-options";
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.id = `${seat}-ponder`;
      input.type = "checkbox";
      input.checked = seatSettings.ponder;
      label.append(input, tr({
        ja: "相手の手番中に思考する（ponder）",
        en: "Think on the opponent's turn (ponder)",
      }));
      group.append(label);
      container.append(group);
    }
  }
}

export function initializeDeclaredSettings(
  root: ParentNode,
  settings: GameSettings,
  engineSeats: readonly Seat[],
): void {
  if (settings.timeControl.kind !== "movetime") {
    throw new Error(tr({
      ja: "宣言設定の時間方式が固定思考時間ではありません。",
      en: "The configured time control is not fixed time per move.",
    }));
  }
  for (const seat of engineSeats) {
    const seatSettings = settings.seats[seat];
    if (seatSettings.kind !== "engine") {
      throw new Error(tr({
        ja: `${seat}のエンジン設定がありません。`,
        en: `Missing engine settings for ${seatName(seat)}.`,
      }));
    }
    queryElement<HTMLInputElement>(`#${seat}-movetime`, root).value = String(
      settings.timeControl.movetimeMs[seat],
    );
  }
}

function updateTimeFields(root: ParentNode): void {
  const clockMode = queryElement<HTMLInputElement>(
    'input[name="timeMode"]:checked',
    root,
  ).value === "clock";
  for (const field of root.querySelectorAll<HTMLElement>(".movetime-field")) {
    field.hidden = clockMode;
  }
  queryElement<HTMLElement>("#clock-fields", root).hidden = !clockMode;
}
