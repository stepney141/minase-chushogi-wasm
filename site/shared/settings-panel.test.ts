// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSettingsPanel, settingsFieldsTemplate } from "./settings-panel";
import type { GamePhase } from "@stepney141/minase-chushogi-ui/game-view";
import type { Seat } from "@stepney141/minase-chushogi-ui/seat";
import { INITIAL_START_POSITION } from "@stepney141/minase-chushogi-ui/start-position";
import { createDefaultGameSettings, declaredSettingsDefaults } from "./state";
import type { GameSnapshot } from "./game";
import type { GameSettings } from "./types";

const FEDERATION = "L0,P0,R1,E0";
const LISHOGI = "L1,L2,P0,P3,R1,E1,E3";
const HACHU = "L1,L3,P0,P5,P6,R2,E1,E2";
const EVALUATIONS = ["A型NNUE", "PST＋FM"];
const ENGINE = {
  initialRules: FEDERATION, maxHashMiB: 32, maxThreads: 1, handshakeComplete: true,
  options: [
    { name: "USI_Hash", type: "spin", defaultValue: "16", declaration: "option name USI_Hash type spin default 16 min 1 max 32" },
  ],
};

function snapshot(phase: GamePhase = "ready", seat: Seat = "white"): GameSnapshot {
  const empty = { options: [], handshakeComplete: false };
  return {
    phase,
    engines: { black: seat === "black" ? ENGINE : empty, white: seat === "white" ? ENGINE : empty },
    moves: [], evals: [], searches: [], boardSnapshots: [], ponderingSeats: [],
  };
}

function setup(ruleSet = FEDERATION, humanSeat: Seat = "black", evaluation = EVALUATIONS[0]) {
  const engineSeat = humanSeat === "black" ? "white" : "black";
  const mode = { humanSeat, engineNames: EVALUATIONS, assignment: { [engineSeat]: evaluation } };
  document.body.innerHTML = settingsFieldsTemplate(mode);
  const settings = { ...declaredSettingsDefaults(ENGINE, engineSeat), ruleSet };
  const panel = createSettingsPanel(document.body, mode);
  const start = vi.fn<(settings: GameSettings) => void>();
  panel.setStartPosition(settings.startPosition);
  panel.bindSettingsForm(() => settings.startPosition, start);
  panel.initializeDeclaredSettings(settings);
  panel.render(settings, snapshot("ready", engineSeat));
  return { panel, settings, start };
}

function element<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (found === null) throw new Error(`Missing element: ${selector}`);
  return found;
}

function select(selector: string, value: string): void {
  const input = element<HTMLSelectElement>(selector);
  input.value = value;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function check(selector: string, checked: boolean): void {
  const input = element<HTMLInputElement>(selector);
  input.checked = checked;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function code(): string {
  return element<HTMLOutputElement>("#rule-set").value;
}

function submit(): void {
  element<HTMLFormElement>("#settings-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

afterEach(() => document.body.replaceChildren());

describe("rule selection", () => {
  it.each([
    ["lishogi", LISHOGI, "L1", "R1", "E3", ["L2", "P3", "E1"]],
    ["federation", FEDERATION, "L0", "R1", "E0", []],
    ["hachu", HACHU, "L1", "R2", "E2", ["L3", "P5", "P6", "E1"]],
  ] as const)("applies every field of the %s preset", (id, expected, lion, repetition, exhaustion, extras) => {
    setup();
    select("#rule-preset", id);
    expect(code()).toBe(expected);
    expect(element<HTMLSelectElement>("#rule-lion").value).toBe(lion);
    expect(element<HTMLSelectElement>("#rule-promotion").value).toBe("P0");
    expect(element<HTMLSelectElement>("#rule-repetition").value).toBe(repetition);
    expect(element<HTMLSelectElement>("#rule-exhaustion").value).toBe(exhaustion);
    expect([...document.querySelectorAll("#rule-options input:checked")].map(({ id }) => id.slice(5))).toEqual(extras);
    expect(element<HTMLDetailsElement>("#rule-details").hidden).toBe(false);
  });

  it("identifies custom edits, keeps them across renders, and restores the matching preset", () => {
    const { panel, settings } = setup(LISHOGI);
    check("#rule-P4", true);
    panel.render(settings, snapshot());
    expect(code()).toBe("L1,L2,P0,P3,P4,R1,E1,E3");
    expect(element<HTMLSelectElement>("#rule-preset").value).toBe("custom");
    check("#rule-P4", false);
    expect(element<HTMLSelectElement>("#rule-preset").value).toBe("lishogi");
  });

  it.each([[LISHOGI, "lishogi", LISHOGI], ["e3,r3,p2,l0,l4,p4", "custom", "L0,L4,P2,P4,R3,E3"]])(
    "restores an initial selection %s", (declared, preset, expected) => {
      setup(declared);
      expect(element<HTMLSelectElement>("#rule-preset").value).toBe(preset);
      expect(code()).toBe(expected);
      expect(element<HTMLButtonElement>("#start-game").disabled).toBe(false);
    },
  );

  it.each(["", "L0,P0,R0,E0"])("requires a choice for an unsupported initial value %j", (declared) => {
    const { start } = setup(declared);
    expect(code()).toBe("");
    expect(element("#rule-set-error").textContent).toContain("プリセットを選択");
    expect(element<HTMLButtonElement>("#start-game").disabled).toBe(true);
    submit();
    expect(start).not.toHaveBeenCalled();
    select("#rule-preset", "federation");
    expect(element("#rule-set-error").textContent).toBe("");
    expect(element<HTMLButtonElement>("#start-game").disabled).toBe(false);
  });

  it("submits canonical selected rules with settings for only the AI seat", () => {
    const { start } = setup();
    select("#rule-lion", "L0+L4");
    select("#rule-repetition", "R3");
    check("#rule-P4", true);
    submit();
    expect(start).toHaveBeenCalledExactlyOnceWith({
      ruleSet: "L0,L4,P0,P4,R3,E0",
      startPosition: INITIAL_START_POSITION,
      seats: { black: { kind: "human" }, white: { kind: "engine", usiHash: 16, ponder: false } },
      timeControl: { kind: "movetime", movetimeMs: { black: 1000, white: 1000 } },
    });
  });

  it.each(["starting", "playing"] as const)("locks every rule control while %s", (phase) => {
    const { panel, settings } = setup(LISHOGI);
    const inputs = [...document.querySelectorAll("#rule-options input, #rule-options select, #rule-preset")];
    panel.render(settings, snapshot(phase));
    expect(inputs.every((input) => input.matches(":disabled"))).toBe(true);
    expect(element<HTMLButtonElement>("#start-game").disabled).toBe(true);
    panel.render(settings, snapshot("finished"));
    expect(inputs.every((input) => !input.matches(":disabled"))).toBe(true);
    expect(code()).toBe(LISHOGI);
  });

  it("uses the app's initial rules once the Worker is ready, even after an early selection", () => {
    const mode = { humanSeat: "black", engineNames: EVALUATIONS, assignment: { white: EVALUATIONS[0] } } as const;
    document.body.innerHTML = settingsFieldsTemplate(mode);
    const panel = createSettingsPanel(document.body, mode);
    const settings = createDefaultGameSettings(FEDERATION, "white");
    panel.render(settings, undefined);
    select("#rule-preset", "lishogi");
    expect(code()).toBe(LISHOGI);
    expect(element<HTMLButtonElement>("#start-game").disabled).toBe(true);
    panel.initializeDeclaredSettings(settings);
    panel.render(settings, snapshot());
    expect(code()).toBe(FEDERATION);
    expect(element<HTMLButtonElement>("#start-game").disabled).toBe(false);
  });
});

describe("engine settings", () => {
  it("accepts the 32 MiB limit, retains edits, and does not show Threads", () => {
    const { panel, settings, start } = setup();
    const input = element<HTMLInputElement>("#white-usi-hash");
    expect(input.max).toBe("32");
    expect(input.value).toBe("16");
    expect(document.querySelector("#white-threads")).toBeNull();
    input.value = "32";
    panel.render(settings, snapshot());
    expect(input.value).toBe("32");
    submit();
    expect(start.mock.calls[0][0].seats.white).toMatchObject({ usiHash: 32 });
    input.value = "33";
    panel.render(settings, snapshot());
    submit();
    expect(start).toHaveBeenCalledTimes(1);
    expect(element("#white-usi-hash-error").textContent).toContain("32 MiB");
  });

  it.each(["33", "Infinity", "9007199254740992", "0", "1.5"])("rejects invalid hash input %s", (value) => {
    const { start } = setup();
    element<HTMLInputElement>("#white-usi-hash").value = value;
    submit();
    expect(start).not.toHaveBeenCalled();
    expect(element("#white-usi-hash-error").textContent).not.toBe("");
  });

  it.each(["starting", "playing"] as const)("locks and keeps the AI's ponder choice while %s", (phase) => {
    const { panel, settings, start } = setup();
    expect(document.querySelector("#black-ponder")).toBeNull();
    const input = element<HTMLInputElement>("#white-ponder");
    expect(input.checked).toBe(false);
    check("#white-ponder", true);
    panel.render(settings, snapshot(phase));
    expect(input.disabled).toBe(true);
    panel.render(settings, snapshot("finished"));
    expect(input.disabled).toBe(false);
    expect(input.checked).toBe(true);
    expect(panel.readSeatInputs()).toEqual({ white: { movetimeMs: 1000, usiHash: 16, ponder: true } });
    submit();
    expect(start.mock.calls[0][0].seats.white).toMatchObject({ ponder: true });
  });

  it("shows only the AI movetime field and reads the draft even in clock mode", () => {
    const { panel } = setup();
    const field = element<HTMLElement>(".movetime-field");
    const clockFields = element<HTMLElement>("#clock-fields");
    expect(clockFields.hidden).toBe(true);
    expect(field.hidden).toBe(false);
    element<HTMLInputElement>("#white-movetime").value = "2400";
    element<HTMLInputElement>("#white-usi-hash").value = "24";
    check('input[name="timeMode"][value="clock"]', true);
    expect(field.hidden).toBe(true);
    expect(clockFields.hidden).toBe(false);
    expect(panel.readSeatInputs()).toEqual({ white: { movetimeMs: 2400, usiHash: 24, ponder: false } });
    check('input[name="timeMode"][value="movetime"]', true);
    expect(field.hidden).toBe(false);
    expect(clockFields.hidden).toBe(true);
  });

  it.each([[0, 1], [2, 0], [2, 3]])("submits main time %s and byo-yomi %s", (main, byoyomi) => {
    const { start } = setup();
    check('input[name="timeMode"][value="clock"]', true);
    element<HTMLInputElement>("#main-minutes").value = "0";
    element<HTMLInputElement>("#main-seconds").value = String(main);
    element<HTMLInputElement>("#byoyomi-seconds").value = String(byoyomi);
    submit();
    expect(start.mock.calls[0][0].timeControl).toEqual({ kind: "clock", mainTimeMs: main * 1000, byoyomiMs: byoyomi * 1000 });
  });
});

describe("human controls", () => {
  it.each([["black", "white", "後手 (AI)"], ["white", "black", "先手 (AI)"]] as const)(
    "shows the correct evaluation select when the human is %s", (humanSeat, engineSeat, legend) => {
      const { panel } = setup(FEDERATION, humanSeat, "PST＋FM");
      expect(element<HTMLInputElement>('input[name="human-seat"]:checked').value).toBe(humanSeat);
      expect(element(".seat-block > legend").textContent).toBe(legend);
      expect(document.querySelector(`#${humanSeat}-engine`)).toBeNull();
      const engine = element<HTMLSelectElement>(`#${engineSeat}-engine`);
      expect([...engine.options].map((option) => option.value)).toEqual(["A型NNUE", "PST＋FM"]);
      expect(engine.value).toBe("PST＋FM");
      const change = vi.fn();
      panel.bindEngineSelects(change);
      select(`#${engineSeat}-engine`, "A型NNUE");
      expect(change).toHaveBeenCalledExactlyOnceWith(engineSeat, "A型NNUE");
    },
  );

  it.each(["idle", "handshake", "ready", "starting", "playing", "finished", "stopped"] as const)(
    "enables resignation only during play and locks the seat and evaluation while starting or playing: %s", (phase) => {
      const { panel, settings } = setup();
      panel.render(settings, snapshot(phase));
      expect(element<HTMLButtonElement>("#resign-game").disabled).toBe(phase !== "playing");
      const locked = phase === "starting" || phase === "playing";
      expect(element<HTMLSelectElement>("#white-engine").disabled).toBe(locked);
      for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="human-seat"]')) {
        expect(radio.disabled).toBe(locked);
      }
    },
  );

  it("wires resignation and calls changeHumanSeat only for the checked radio", () => {
    const { panel, settings } = setup();
    const resign = vi.fn();
    const changeHumanSeat = vi.fn();
    panel.bindHumanControls({ resign, changeHumanSeat });
    check('input[name="human-seat"][value="black"]', false);
    expect(changeHumanSeat).not.toHaveBeenCalled();
    check('input[name="human-seat"][value="white"]', true);
    expect(changeHumanSeat).toHaveBeenCalledExactlyOnceWith("white");
    panel.render(settings, snapshot("playing"));
    element<HTMLButtonElement>("#resign-game").click();
    expect(resign).toHaveBeenCalledOnce();
  });
});

describe("starting position", () => {
  it("shows the starting position and its history note and edits with the selected rules", () => {
    const { panel } = setup();
    expect(element("#start-position-summary").textContent).toBe("初期局面");
    expect(element("#start-position-history").textContent).toContain("千日手の判定はその局面から");
    const baseSfen = "11k/12/12/12/12/12/12/12/12/12/12/K10G w - 41";
    panel.setStartPosition({ baseSfen, moves: ["1a2a"] });
    expect(element("#start-position-summary").textContent).toBe(`position sfen ${baseSfen} moves 1a2a`);
    const edit = vi.fn();
    panel.bindStartPositionEditor(edit);
    select("#rule-preset", "lishogi");
    element<HTMLButtonElement>("#edit-start-position").click();
    expect(edit).toHaveBeenCalledExactlyOnceWith(LISHOGI);
  });

  it("locks all settings while editing, including newly rendered options", () => {
    const { panel, settings, start } = setup(LISHOGI);
    panel.setEditingPosition(true);
    submit();
    expect(start).not.toHaveBeenCalled();
    if (settings.seats.white.kind !== "engine") throw new Error("Expected an engine seat");
    const declared = { ...settings, seats: { ...settings.seats, white: { ...settings.seats.white, multiPv: 2 } } };
    panel.render(declared, snapshot());
    expect(element("#white-multipv").matches(":disabled")).toBe(true);
    for (const control of document.querySelectorAll("#settings-form :is(input, select, button)")) {
      expect(control.matches(":disabled")).toBe(true);
    }
    panel.setEditingPosition(false);
    for (const selector of ["#edit-start-position", "#start-game", "#rule-preset", "#rule-P4", "#white-multipv", "#white-engine"]) {
      expect(element(selector).matches(":disabled")).toBe(false);
    }
  });
});
