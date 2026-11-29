import { queryElement } from "./dom";

export interface HeaderView {
  render(connectionState: string, error: boolean): void;
}

export function headerTemplate(): string {
  return `
    <header class="app-header">
      <div>
        <p class="eyebrow">人間対AI</p>
        <h1>minase 中将棋</h1>
      </div>
      <p id="connection-state" class="connection-state" role="status">エンジンを読み込み中…</p>
    </header>
  `;
}

export function createHeader(root: ParentNode): HeaderView {
  const connectionState = queryElement<HTMLElement>("#connection-state", root);
  return {
    render(value: string, error: boolean): void {
      connectionState.textContent = value;
      connectionState.classList.toggle("error", error);
    },
  };
}
