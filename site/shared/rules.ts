/** Rule codes and descriptions follow Minase RULES.md, edition 14, articles 29–33. */
import { tr } from "./i18n";

export type RuleExtra = "L2" | "L3" | "P3" | "P4" | "P5" | "P6" | "E1";

export interface RuleSelection {
  lion: "L0" | "L0+L4" | "L1";
  promotion: "P0" | "P1" | "P2";
  repetition: "R1" | "R2" | "R3";
  exhaustion: "E0" | "E2" | "E3";
  extras: readonly RuleExtra[];
}

export const HACHU_RULE_SET = "L1,L3,P0,P5,P6,R2,E1,E2";

export const RULE_PRESETS = [
  {
    id: "lishogi",
    label: "Lishogi",
    description: tr({
      ja: "Lishogiに近い対局条件です。麒麟成獅子への取り返し、香車の最奥段救済、裸玉の即時裁定を採用します。",
      en: "Close to the conditions on Lishogi. Allows recapturing a Lion promoted from a Kirin, gives Lances an extra promotion chance on the last rank, and adjudicates bare kings immediately.",
    }),
    code: "L1,L2,P0,P3,R1,E1,E3",
  },
  {
    id: "federation",
    label: tr({ ja: "中将棋連盟標準（千日手はLishogi式）", en: "JCSA standard (Lishogi-style repetition)" }),
    description: tr({
      ja: "Minaseの規則セットJCSAと同じ構成です。連盟式千日手のR0はMinaseで選択できないため、Lishogi式のR1を採用します。",
      en: "The same as Minase's JCSA rule set. Minase cannot select R0, the Japan Chu Shogi Association's repetition rule, so this uses Lishogi-style R1 instead.",
    }),
    code: "L0,P0,R1,E0",
  },
  {
    id: "hachu",
    label: tr({ ja: "HaChu既定設定に対応", en: "HaChu defaults" }),
    description: tr({
      ja: "HaChuの既定設定に対応する構成です。ただし、HaChuの反復判定は先獅子状態を含まないため、Minaseと完全には一致しません。",
      en: "Corresponds to HaChu's default settings. HaChu's repetition check ignores the Lion-trading state, so it does not match Minase exactly.",
    }),
    code: HACHU_RULE_SET,
  },
] as const;

export const RULE_GROUPS = [
  {
    key: "lion",
    label: tr({ ja: "獅子", en: "Lion" }),
    options: [
      {
        value: "L0",
        label: tr({ ja: "足条件付き先獅子", en: "Lion trading for protected Lions" }),
        description: tr({
          ja: "非獅子に獅子を取られた直後は、足のある相手獅子を取れません。",
          en: "Right after a non-Lion captures your Lion, you cannot capture the opponent's Lion if it is protected.",
        }),
      },
      {
        value: "L0+L4",
        label: tr({ ja: "足条件付き先獅子（非獅子限定）", en: "Lion trading for protected Lions (non-Lion captures only)" }),
        description: tr({
          ja: "足条件付きの禁止を、非獅子による獅子の捕獲だけに適用します。",
          en: "Applies the ban on capturing a protected Lion only to captures by non-Lion pieces.",
        }),
      },
      {
        value: "L1",
        label: tr({ ja: "足条件なし先獅子", en: "Lion trading regardless of protection" }),
        description: tr({
          ja: "非獅子に獅子を取られた直後は、足の有無にかかわらず非獅子で相手獅子を取れません。",
          en: "Right after a non-Lion captures your Lion, you cannot capture the opponent's Lion with a non-Lion, whether or not it is protected.",
        }),
      },
    ],
  },
  {
    key: "promotion",
    label: tr({ ja: "成り", en: "Promotion" }),
    options: [
      {
        value: "P0",
        label: tr({ ja: "連盟標準の成り", en: "JCSA standard promotion" }),
        description: tr({
          ja: "敵陣へ入る着手で成れます。不成後は敵陣内の捕獲や再入陣などで成る機会を得ます。",
          en: "A piece can promote on a move into the promotion zone. After declining, it gets another chance by capturing inside the zone, re-entering the zone, and so on.",
        }),
      },
      {
        value: "P1",
        label: tr({ ja: "Hodges式成り権回復", en: "Hodges-style promotion recovery" }),
        description: tr({
          ja: "敵陣内で不成を選んだ後、その駒を敵陣内でさらに1回動かすと、次の敵陣内の非捕獲移動でも成れます。",
          en: "After declining promotion inside the promotion zone, moving that piece once more inside the zone lets it promote on its next non-capturing move inside the zone.",
        }),
      },
      {
        value: "P2",
        label: tr({ ja: "HaChu式の寛容な成り", en: "HaChu-style lenient promotion" }),
        description: tr({
          ja: "移動元か移動先が敵陣なら非捕獲でも成れます。入陣時に不成を選ぶと、その側の直後の1手番だけ非捕獲では成れません。",
          en: "A piece can promote even without capturing if the move starts or ends in the promotion zone. Declining promotion on entering the zone forbids non-capturing promotion on that side's next turn only.",
        }),
      },
    ],
  },
  {
    key: "repetition",
    label: tr({ ja: "反復", en: "Repetition" }),
    options: [
      {
        value: "R1",
        label: tr({ ja: "Lishogi式4回反復", en: "Lishogi-style fourfold repetition" }),
        description: tr({
          ja: "同一局面の4回目は原則引き分けとし、一方だけが継続して攻撃した場合はその側の負けとします。",
          en: "The fourth occurrence of the same position is normally a draw. If only one side kept attacking throughout, that side loses.",
        }),
      },
      {
        value: "R2",
        label: tr({ ja: "既出局面の再現禁止", en: "No repeated positions" }),
        description: tr({
          ja: "同じ手番の既出局面を再現する着手を禁止します。",
          en: "Forbids moves that recreate an earlier position with the same side to move.",
        }),
      },
      {
        value: "R3",
        label: tr({ ja: "4回目の出現禁止", en: "No fourth occurrence" }),
        description: tr({
          ja: "同じ手番の同一局面が4回目に現れる着手だけを禁止します。",
          en: "Forbids only moves that make the same position with the same side to move appear for the fourth time.",
        }),
      },
    ],
  },
  {
    key: "exhaustion",
    label: tr({ ja: "終局", en: "Game end" }),
    options: [
      {
        value: "E0",
        label: tr({ ja: "連盟標準の駒枯れ", en: "JCSA bare-king rule" }),
        description: tr({
          ja: "双方に王駒が1枚ずつあり、王駒以外の駒が一方に1枚だけ残る場合に裁定します。歩兵と仲人は成りが必要で、直後の取り返しを認めます。最奥段で動けない歩兵と香車は数えません。",
          en: "Adjudicates when each side has one royal piece and only one side has a single non-royal piece left. A Pawn or Go-Between must promote first, and an immediate recapture is allowed. Pawns and Lances that cannot move on the last rank are not counted.",
        }),
      },
      {
        value: "E2",
        label: tr({ ja: "駒枯れを採用しない", en: "No bare-king rule" }),
        description: tr({
          ja: "駒枯れでは終局せず、王駒の詰みまたは捕獲で勝敗を決めます。",
          en: "Running out of pieces does not end the game. It is decided by checkmating or capturing royal pieces.",
        }),
      },
      {
        value: "E3",
        label: tr({ ja: "Lishogi式裸玉裁定", en: "Lishogi-style bare-king adjudication" }),
        description: tr({
          ja: "王駒だけになった側の敗北を、相手の駒数と王手、隣接する駒の条件に従って即時に裁定します。双方が裸玉なら、王手がなければ引き分けです。最奥段で動けない歩兵と香車は裸玉の判定から除きます。",
          en: "A side left with only its royal piece loses immediately, subject to conditions on the opponent's piece count, checks, and adjacent pieces. If both sides have bare kings and there is no check, the game is a draw. Pawns and Lances that cannot move on the last rank are ignored when judging bare kings.",
        }),
      },
    ],
  },
] as const;

export const RULE_EXTRAS = [
  {
    code: "L2",
    group: "lion",
    label: tr({ ja: "麒麟成獅子の取り返しを認める", en: "Allow recapturing a Lion promoted from a Kirin" }),
    description: tr({
      ja: "麒麟が獅子を取って成った場合、その新しい獅子を直後に取り返せます。",
      en: "When a Kirin captures a Lion and promotes, the new Lion can be recaptured immediately.",
    }),
  },
  {
    code: "L3",
    group: "lion",
    label: tr({ ja: "段階別に足を判定する", en: "Judge protection per step" }),
    description: tr({
      ja: "唯一の足である歩兵か仲人を1段階目で取ると、2段階目で獅子を取れます。",
      en: "A Lion that captures the only protector, a Pawn or Go-Between, on its first step may capture the Lion on its second step.",
    }),
  },
  {
    code: "P3",
    group: "promotion",
    label: tr({ ja: "香車の最奥段救済", en: "Last-rank promotion for Lances" }),
    description: tr({
      ja: "香車にも最奥段で非捕獲による追加の成る機会を与えます。",
      en: "Lances also get an extra chance to promote with a non-capturing move on the last rank.",
    }),
  },
  {
    code: "P4",
    group: "promotion",
    label: tr({ ja: "仲人の最奥段救済", en: "Last-rank promotion for Go-Betweens" }),
    description: tr({
      ja: "仲人にも最奥段で非捕獲による追加の成る機会を与えます。",
      en: "Go-Betweens also get an extra chance to promote with a non-capturing move on the last rank.",
    }),
  },
  {
    code: "P5",
    group: "promotion",
    label: tr({ ja: "HaChu式歩兵の成り", en: "HaChu-style Pawn promotion" }),
    description: tr({
      ja: "入陣時に不成を選んだ歩兵は、以後最奥段への成れる着手でのみ強制的に成ります。最奥段の追加救済は適用しません。",
      en: "A Pawn that declined promotion on entering the zone afterwards promotes only on a promotable move to the last rank, where promotion is forced. The extra last-rank chance does not apply.",
    }),
  },
  {
    code: "P6",
    group: "promotion",
    label: tr({ ja: "歩兵と香車の最奥段強制成り", en: "Forced last-rank promotion for Pawns and Lances" }),
    description: tr({
      ja: "歩兵と香車が最奥段へ進む着手で成れる場合は、必ず成ります。",
      en: "A Pawn or Lance moving to the last rank must promote if it can.",
    }),
  },
  {
    code: "E1",
    group: "exhaustion",
    label: tr({ ja: "最後の王駒の実捕獲で終局する", en: "End the game when the last royal piece is captured" }),
    description: tr({
      ja: "詰みだけでは終局せず、最後の王駒が実際に取られるまで続けます。駒枯れの設定は別に適用します。",
      en: "Checkmate alone does not end the game; play continues until the last royal piece is actually captured. The bare-king setting applies separately.",
    }),
  },
] as const;

const CODE_ORDER = [
  "L0",
  "L1",
  "L2",
  "L3",
  "L4",
  "P0",
  "P1",
  "P2",
  "P3",
  "P4",
  "P5",
  "P6",
  "R1",
  "R2",
  "R3",
  "E0",
  "E1",
  "E2",
  "E3",
] as const;

function selectCode<T extends string>(
  codes: readonly string[],
  options: readonly T[],
  label: string,
): T {
  const selected = options.filter((code) => codes.includes(code));
  if (selected.length !== 1 || selected[0] === undefined) {
    throw new Error(tr({ ja: `${label}の規則を1つ指定してください。`, en: `Specify exactly one ${label} rule.` }));
  }
  return selected[0];
}

export function parseRuleSet(value: string): RuleSelection {
  const named = value.toLowerCase();
  const expanded =
    named === "lishogi"
      ? RULE_PRESETS[0].code
      : named === "jcsa"
        ? RULE_PRESETS[1].code
        : value;
  const codes = expanded.toUpperCase().split(",");
  for (const code of codes) {
    if (!CODE_ORDER.some((known) => known === code)) {
      throw new Error(tr({ ja: `未対応または不正な規則コードです: ${code}`, en: `Unsupported or invalid rule code: ${code}` }));
    }
  }
  if (new Set(codes).size !== codes.length)
    throw new Error(tr({ ja: "規則コードが重複しています。", en: "Duplicate rule codes." }));
  const lion = selectCode(codes, ["L0", "L1"] as const, RULE_GROUPS[0].label);
  if (codes.includes("L4") && lion !== "L0")
    throw new Error(tr({ ja: "L4はL0とのみ併用できます。", en: "L4 can only be combined with L0." }));
  return {
    lion: codes.includes("L4") ? "L0+L4" : lion,
    promotion: selectCode(codes, ["P0", "P1", "P2"] as const, RULE_GROUPS[1].label),
    repetition: selectCode(codes, ["R1", "R2", "R3"] as const, RULE_GROUPS[2].label),
    exhaustion: selectCode(codes, ["E0", "E2", "E3"] as const, RULE_GROUPS[3].label),
    extras: RULE_EXTRAS.filter(({ code }) => codes.includes(code)).map(
      ({ code }) => code,
    ),
  };
}

export function serializeRuleSet(selection: RuleSelection): string {
  for (const group of RULE_GROUPS) {
    if (!group.options.some(({ value }) => value === selection[group.key])) {
      throw new Error(tr({ ja: `${group.label}の規則を1つ指定してください。`, en: `Specify exactly one ${group.label} rule.` }));
    }
  }
  if (
    selection.extras.some(
      (code) => !RULE_EXTRAS.some((extra) => extra.code === code),
    )
  ) {
    throw new Error(tr({ ja: "未対応の追加規則です。", en: "Unsupported additional rule." }));
  }
  const codes = [
    ...selection.lion.split("+"),
    selection.promotion,
    selection.repetition,
    selection.exhaustion,
    ...selection.extras,
  ];
  if (new Set(codes).size !== codes.length)
    throw new Error(tr({ ja: "規則コードが重複しています。", en: "Duplicate rule codes." }));
  return CODE_ORDER.filter((code) => codes.includes(code)).join(",");
}

export function matchingRulePreset(
  selection: RuleSelection,
): (typeof RULE_PRESETS)[number] | undefined {
  const code = serializeRuleSet(selection);
  return RULE_PRESETS.find((preset) => preset.code === code);
}
