import type { Seat } from "./types";

export const LANGUAGES = ["ja", "en"] as const;
export type Language = (typeof LANGUAGES)[number];
export type Localized = Readonly<Record<Language, string>>;

const DEFAULT_LANGUAGE: Language = "en";
let current: Language | undefined;

/**
 * Picks the display language: the `lang` URL parameter, then the browser's
 * preferred languages in order, then English.
 */
export function detectLanguage(requested: string | null, preferred: readonly string[]): Language {
  for (const tag of requested === null ? preferred : [requested, ...preferred]) {
    const primary = tag.split("-", 1)[0].toLowerCase();
    const match = LANGUAGES.find((language) => language === primary);
    if (match !== undefined) return match;
  }
  return DEFAULT_LANGUAGE;
}

export function language(): Language {
  current ??= detectLanguage(new URL(location.href).searchParams.get("lang"), navigator.languages);
  return current;
}

/** Fixes the language before any text is rendered. Only the test setup calls this. */
export function setLanguage(next: Language): void {
  current = next;
}

export function tr(text: Localized): string {
  return text[language()];
}

export function seatName(seat: Seat): string {
  return seat === "black" ? tr({ ja: "先手", en: "Black" }) : tr({ ja: "後手", en: "White" });
}

/** The same page shown in `next`. Switching reloads the page. */
export function languageUrl(href: string, next: Language): string {
  const url = new URL(href);
  url.searchParams.set("lang", next);
  return url.href;
}
