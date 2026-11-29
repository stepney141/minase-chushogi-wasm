import { formatOptionalNumber, queryElement } from "@stepney141/minase-chushogi-ui/dom";
import { seatName, tr } from "@stepney141/minase-chushogi-ui/i18n";
import type { Seat } from "@stepney141/minase-chushogi-ui/seat";
import type { RecordedSearchView } from "./state";
import type { SearchDisplay, SearchInfoBySeat } from "./types";

export interface SearchInfoView {
  render(searchInfo: SearchInfoBySeat, recorded?: RecordedSearchView): void;
}

export function searchInfoTemplate(seats: readonly Seat[]): string {
  return `
        <section class="card" aria-labelledby="search-heading">
          <div class="section-heading compact-heading">
            <div>
              <p id="search-kicker" class="section-kicker">${tr({ ja: "最新値", en: "Latest values" })}</p>
              <h2 id="search-heading">${tr({ ja: "探索情報", en: "Search information" })}</h2>
            </div>
          </div>
          <div class="search-columns${seats.length === 1 ? " single-seat" : ""}">
            ${seats.map((seat) => searchSeatTemplate(seat)).join("")}
          </div>
        </section>
  `;
}

function searchSeatTemplate(seat: Seat): string {
  const black = seat === "black";
  return `
            <section aria-labelledby="${seat}-search-heading">
              <h3 id="${seat}-search-heading">
                <span class="seat-mark ${seat}-mark">${black ? tr({ ja: "先", en: "B" }) : tr({ ja: "後", en: "W" })}</span>
                ${seatName(seat)}
                <span id="${seat}-search-source" class="search-source" hidden></span>
              </h3>
              <div id="${seat}-search"></div>
            </section>`;
}

export function createSearchInfo(
  root: ParentNode,
  seats: readonly Seat[],
): SearchInfoView {
  const kicker = queryElement("#search-kicker", root);
  const columns = seats.map((seat) => ({
    seat,
    container: queryElement<HTMLDivElement>(`#${seat}-search`, root),
    source: queryElement<HTMLElement>(`#${seat}-search-source`, root),
  }));
  return {
    render(searchInfo, recorded): void {
      kicker.textContent = recorded === undefined
        ? tr({ ja: "最新値", en: "Latest values" })
        : tr({ ja: `${recorded.ply}手目の局面`, en: `Position at move ${recorded.ply}` });
      const displayed = recorded?.searchInfo ?? searchInfo;
      for (const { seat, container, source } of columns) {
        const ply = recorded?.sourcePly[seat];
        source.hidden = ply === undefined;
        source.textContent = ply === undefined ? "" : tr({ ja: `${ply}手目の探索`, en: `Search at move ${ply}` });
        renderSeatSearch(container, displayed[seat]);
      }
    },
  };
}

function renderSeatSearch(
  container: HTMLDivElement,
  info: SearchDisplay,
): void {
  const values: readonly [string, string][] = [
    ["depth", formatOptionalNumber(info.depth)],
    ["score", info.score ?? "—"],
    ["nodes", formatOptionalNumber(info.nodes)],
    ["nps", formatOptionalNumber(info.nps)],
  ];
  const list = document.createElement("dl");
  list.className = "search-grid";
  for (const [label, value] of values) {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    term.textContent = label;
    const description = document.createElement("dd");
    description.className = "numeric";
    description.textContent = value;
    row.append(term, description);
    list.append(row);
  }
  if (info.variations.length <= 1) {
    const pv = document.createElement("p");
    pv.className = "pv-line";
    pv.textContent = `pv ${info.variations[0]?.pv ?? "—"}`;
    container.replaceChildren(list, pv);
    return;
  }
  const variations = document.createElement("ol");
  variations.className = "pv-list";
  variations.setAttribute("aria-label", tr({ ja: "読み筋", en: "Principal variations" }));
  for (const { rank, score, pv } of info.variations) {
    const row = document.createElement("li");
    row.value = rank;
    row.textContent = tr({ ja: `${score ?? "—"}　${pv}`, en: `${score ?? "—"} ${pv}` });
    variations.append(row);
  }
  container.replaceChildren(list, variations);
}
