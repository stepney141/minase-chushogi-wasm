import { queryElement } from "@stepney141/minase-chushogi-ui/dom";
import { tr } from "@stepney141/minase-chushogi-ui/i18n";
import {
  RULE_EXTRAS,
  RULE_GROUPS,
  RULE_PRESETS,
  matchingRulePreset,
  parseRuleSet,
  serializeRuleSet,
} from "@stepney141/minase-chushogi-ui/rules";
import type { RuleSelection } from "@stepney141/minase-chushogi-ui/rules";

export function ruleSettingsTemplate(): string {
  return `
    <div class="rule-settings">
      <label class="field">
        <span>${tr({ ja: "規則プリセット", en: "Rule preset" })}</span>
        <select id="rule-preset" aria-describedby="rule-description rule-set-error">
          <option value="" disabled selected>${tr({ ja: "規則を選択してください", en: "Select rules" })}</option>
          ${RULE_PRESETS.map((preset) => `<option value="${preset.id}">${preset.label}</option>`).join("")}
          <option value="custom" disabled>${tr({ ja: "カスタム", en: "Custom" })}</option>
        </select>
      </label>
      <p id="rule-description" class="rule-description"></p>
      <small id="rule-set-error" class="field-error" role="alert"></small>
      <details id="rule-details" hidden>
        <summary>${tr({ ja: "個別設定", en: "Individual settings" })}</summary>
        <p class="rule-description">${tr({
          ja: "「足」は獅子を取った相手駒を取り返せる味方の利き、「王駒」は王将、玉将、太子を指します。",
          en: "A Lion is “protected” when a friendly piece could recapture the piece that captures it. “Royal piece” means a King or Crown Prince.",
        })}</p>
        <fieldset id="rule-options" class="rule-options">
          <legend>${tr({ ja: "個別の規則", en: "Individual rules" })}</legend>
          ${RULE_GROUPS.map(
            (group) => `
            <fieldset class="rule-group">
              <legend>${group.label}</legend>
              <label class="field">
                <span>${tr({ ja: "基本規則", en: "Base rule" })}</span>
                <select id="rule-${group.key}" aria-label="${tr({ ja: `${group.label}の基本規則`, en: `${group.label} base rule` })}" aria-describedby="rule-${group.key}-description">
                  ${group.options.map((option) => `<option value="${option.value}">${option.label}</option>`).join("")}
                </select>
              </label>
              <p id="rule-${group.key}-description" class="rule-description"></p>
              ${RULE_EXTRAS.filter((extra) => extra.group === group.key)
                .map(
                  (extra) => `
                <label class="rule-extra">
                  <input id="rule-${extra.code}" type="checkbox" aria-describedby="rule-${extra.code}-description">
                  <span>${extra.label}</span>
                </label>
                <p id="rule-${extra.code}-description" class="rule-description">${extra.description}</p>
              `,
                )
                .join("")}
            </fieldset>
          `,
          ).join("")}
        </fieldset>
        <p class="rule-description">${tr({
          ja: "規則の参考資料：<a href=\"https://www.chushogi-renmei.com/kouza/rule2007.htm\" target=\"_blank\" rel=\"noreferrer\">中将棋連盟の競技規則</a>、<a href=\"https://lishogi.org/variant/chushogi\" target=\"_blank\" rel=\"noreferrer\">Lishogiの規則説明</a>。",
          en: "References: <a href=\"https://www.chushogi-renmei.com/kouza/rule2007.htm\" target=\"_blank\" rel=\"noreferrer\">Japan Chu Shogi Association competition rules</a> (Japanese), <a href=\"https://lishogi.org/variant/chushogi\" target=\"_blank\" rel=\"noreferrer\">Lishogi's rules</a>.",
        })}</p>
      </details>
      <p class="rule-code"><span>${tr({ ja: "規則コード", en: "Rule code" })}</span> <output id="rule-set" aria-live="polite"></output></p>
    </div>
  `;
}

export function createRuleSettings(root: ParentNode, changed: () => void) {
  const presetInput = queryElement<HTMLSelectElement>("#rule-preset", root);
  const output = queryElement<HTMLOutputElement>("#rule-set", root);
  const description = queryElement<HTMLElement>("#rule-description", root);
  const error = queryElement<HTMLElement>("#rule-set-error", root);
  const details = queryElement<HTMLDetailsElement>("#rule-details", root);
  const options = queryElement<HTMLFieldSetElement>("#rule-options", root);
  let selection: RuleSelection | undefined;
  let locked = false;

  function update(): void {
    presetInput.disabled = locked;
    options.disabled = locked || selection === undefined;
    details.hidden = selection === undefined;
    if (selection === undefined) {
      presetInput.value = "";
      description.textContent = "";
      output.value = "";
      return;
    }
    const preset = matchingRulePreset(selection);
    presetInput.value = preset === undefined ? "custom" : preset.id;
    description.textContent =
      preset === undefined
        ? tr({ ja: "個別に選択した規則を使います。", en: "Uses the individually selected rules." })
        : preset.description;
    output.value = serializeRuleSet(selection);
    for (const group of RULE_GROUPS) {
      const value = selection[group.key];
      queryElement<HTMLSelectElement>(`#rule-${group.key}`, root).value = value;
      const option = group.options.find(
        (candidate) => candidate.value === value,
      );
      if (option === undefined) {
        throw new Error(tr({ ja: `規則の選択肢がありません: ${value}`, en: `No such rule option: ${value}` }));
      }
      queryElement<HTMLElement>(
        `#rule-${group.key}-description`,
        root,
      ).textContent = option.description;
    }
    for (const extra of RULE_EXTRAS) {
      queryElement<HTMLInputElement>(`#rule-${extra.code}`, root).checked =
        selection.extras.includes(extra.code);
    }
  }

  function select(next: RuleSelection): void {
    selection = next;
    error.textContent = "";
    update();
    changed();
  }

  presetInput.addEventListener("change", () => {
    if (locked) return;
    const preset = RULE_PRESETS.find(
      (candidate) => candidate.id === presetInput.value,
    );
    if (preset === undefined) {
      throw new Error(tr({ ja: `規則プリセットがありません: ${presetInput.value}`, en: `No such rule preset: ${presetInput.value}` }));
    }
    select(parseRuleSet(preset.code));
  });

  options.addEventListener("change", () => {
    if (locked || selection === undefined) return;
    const codes = RULE_GROUPS.map((group) =>
      queryElement<HTMLSelectElement>(`#rule-${group.key}`, root).value.replace(
        "+",
        ",",
      ),
    );
    for (const extra of RULE_EXTRAS) {
      if (queryElement<HTMLInputElement>(`#rule-${extra.code}`, root).checked) {
        codes.push(extra.code);
      }
    }
    select(parseRuleSet(codes.join(",")));
  });

  update();
  return {
    read(): string {
      return selection === undefined ? "" : serializeRuleSet(selection);
    },
    initialize(value: string): void {
      try {
        if (value === "") {
          throw new Error(tr({ ja: "規則の初期値が未設定です。", en: "The initial rules are not set." }));
        }
        select(parseRuleSet(value));
      } catch (cause: unknown) {
        selection = undefined;
        const message = cause instanceof Error ? cause.message : String(cause);
        error.textContent = tr({ ja: `${message} プリセットを選択してください。`, en: `${message} Select a preset.` });
        update();
        changed();
      }
    },
    render(isLocked: boolean): void {
      locked = isLocked;
      update();
    },
  };
}
