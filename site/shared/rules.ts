/** Rule codes and descriptions follow Minase RULES.md, edition 14, articles 29–33. */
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
    description:
      "Lishogiに近い対局条件です。麒麟成獅子への取り返し、香車の最奥段救済、裸玉の即時裁定を採用します。",
    code: "L1,L2,P0,P3,R1,E1,E3",
  },
  {
    id: "federation",
    label: "中将棋連盟標準（千日手はLishogi式）",
    description:
      "Minaseの規則セットJCSAと同じ構成です。連盟式千日手のR0はMinaseで選択できないため、Lishogi式のR1を採用します。",
    code: "L0,P0,R1,E0",
  },
  {
    id: "hachu",
    label: "HaChu既定設定に対応",
    description:
      "HaChuの既定設定に対応する構成です。ただし、HaChuの反復判定は先獅子状態を含まないため、Minaseと完全には一致しません。",
    code: HACHU_RULE_SET,
  },
] as const;

export const RULE_GROUPS = [
  {
    key: "lion",
    label: "獅子",
    options: [
      {
        value: "L0",
        label: "足条件付き先獅子",
        description:
          "非獅子に獅子を取られた直後は、足のある相手獅子を取れません。",
      },
      {
        value: "L0+L4",
        label: "足条件付き先獅子（非獅子限定）",
        description:
          "足条件付きの禁止を、非獅子による獅子の捕獲だけに適用します。",
      },
      {
        value: "L1",
        label: "足条件なし先獅子",
        description:
          "非獅子に獅子を取られた直後は、足の有無にかかわらず非獅子で相手獅子を取れません。",
      },
    ],
  },
  {
    key: "promotion",
    label: "成り",
    options: [
      {
        value: "P0",
        label: "連盟標準の成り",
        description:
          "敵陣へ入る着手で成れます。不成後は敵陣内の捕獲や再入陣などで成る機会を得ます。",
      },
      {
        value: "P1",
        label: "Hodges式成り権回復",
        description:
          "敵陣内で不成を選んだ後、その駒を敵陣内でさらに1回動かすと、次の敵陣内の非捕獲移動でも成れます。",
      },
      {
        value: "P2",
        label: "HaChu式の寛容な成り",
        description:
          "移動元か移動先が敵陣なら非捕獲でも成れます。入陣時に不成を選ぶと、その側の直後の1手番だけ非捕獲では成れません。",
      },
    ],
  },
  {
    key: "repetition",
    label: "反復",
    options: [
      {
        value: "R1",
        label: "Lishogi式4回反復",
        description:
          "同一局面の4回目は原則引き分けとし、一方だけが継続して攻撃した場合はその側の負けとします。",
      },
      {
        value: "R2",
        label: "既出局面の再現禁止",
        description: "同じ手番の既出局面を再現する着手を禁止します。",
      },
      {
        value: "R3",
        label: "4回目の出現禁止",
        description: "同じ手番の同一局面が4回目に現れる着手だけを禁止します。",
      },
    ],
  },
  {
    key: "exhaustion",
    label: "終局",
    options: [
      {
        value: "E0",
        label: "連盟標準の駒枯れ",
        description: "双方に王駒が1枚ずつあり、王駒以外の駒が一方に1枚だけ残る場合に裁定します。歩兵と仲人は成りが必要で、直後の取り返しを認めます。最奥段で動けない歩兵と香車は数えません。",
      },
      {
        value: "E2",
        label: "駒枯れを採用しない",
        description:
          "駒枯れでは終局せず、王駒の詰みまたは捕獲で勝敗を決めます。",
      },
      {
        value: "E3",
        label: "Lishogi式裸玉裁定",
        description:
          "王駒だけになった側の敗北を、相手の駒数と王手、隣接する駒の条件に従って即時に裁定します。双方が裸玉なら、王手がなければ引き分けです。最奥段で動けない歩兵と香車は裸玉の判定から除きます。",
      },
    ],
  },
] as const;

export const RULE_EXTRAS = [
  {
    code: "L2",
    group: "lion",
    label: "麒麟成獅子の取り返しを認める",
    description:
      "麒麟が獅子を取って成った場合、その新しい獅子を直後に取り返せます。",
  },
  {
    code: "L3",
    group: "lion",
    label: "段階別に足を判定する",
    description:
      "唯一の足である歩兵か仲人を1段階目で取ると、2段階目で獅子を取れます。",
  },
  {
    code: "P3",
    group: "promotion",
    label: "香車の最奥段救済",
    description: "香車にも最奥段で非捕獲による追加の成る機会を与えます。",
  },
  {
    code: "P4",
    group: "promotion",
    label: "仲人の最奥段救済",
    description: "仲人にも最奥段で非捕獲による追加の成る機会を与えます。",
  },
  {
    code: "P5",
    group: "promotion",
    label: "HaChu式歩兵の成り",
    description:
      "入陣時に不成を選んだ歩兵は、以後最奥段への成れる着手でのみ強制的に成ります。最奥段の追加救済は適用しません。",
  },
  {
    code: "P6",
    group: "promotion",
    label: "歩兵と香車の最奥段強制成り",
    description: "歩兵と香車が最奥段へ進む着手で成れる場合は、必ず成ります。",
  },
  {
    code: "E1",
    group: "exhaustion",
    label: "最後の王駒の実捕獲で終局する",
    description:
      "詰みだけでは終局せず、最後の王駒が実際に取られるまで続けます。駒枯れの設定は別に適用します。",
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
    throw new Error(`${label}の規則を1つ指定してください。`);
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
      throw new Error(`未対応または不正な規則コードです: ${code}`);
    }
  }
  if (new Set(codes).size !== codes.length)
    throw new Error("規則コードが重複しています。");
  const lion = selectCode(codes, ["L0", "L1"] as const, "獅子");
  if (codes.includes("L4") && lion !== "L0")
    throw new Error("L4はL0とのみ併用できます。");
  return {
    lion: codes.includes("L4") ? "L0+L4" : lion,
    promotion: selectCode(codes, ["P0", "P1", "P2"] as const, "成り"),
    repetition: selectCode(codes, ["R1", "R2", "R3"] as const, "反復"),
    exhaustion: selectCode(codes, ["E0", "E2", "E3"] as const, "終局"),
    extras: RULE_EXTRAS.filter(({ code }) => codes.includes(code)).map(
      ({ code }) => code,
    ),
  };
}

export function serializeRuleSet(selection: RuleSelection): string {
  for (const group of RULE_GROUPS) {
    if (!group.options.some(({ value }) => value === selection[group.key])) {
      throw new Error(`${group.label}の規則を1つ指定してください。`);
    }
  }
  if (
    selection.extras.some(
      (code) => !RULE_EXTRAS.some((extra) => extra.code === code),
    )
  ) {
    throw new Error("未対応の追加規則です。");
  }
  const codes = [
    ...selection.lion.split("+"),
    selection.promotion,
    selection.repetition,
    selection.exhaustion,
    ...selection.extras,
  ];
  if (new Set(codes).size !== codes.length)
    throw new Error("規則コードが重複しています。");
  return CODE_ORDER.filter((code) => codes.includes(code)).join(",");
}

export function matchingRulePreset(
  selection: RuleSelection,
): (typeof RULE_PRESETS)[number] | undefined {
  const code = serializeRuleSet(selection);
  return RULE_PRESETS.find((preset) => preset.code === code);
}
