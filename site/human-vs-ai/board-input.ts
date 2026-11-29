import type { Key } from "shogiground/types";

import type { BoardView } from "@stepney141/minase-chushogi-ui/board";
import type { Seat } from "@stepney141/minase-chushogi-ui/seat";
import { stepInput } from "./input-machine";
import {
  firstStepDests,
  parseMoveCandidates,
  promotionChoice,
} from "./move-candidates";
import type { InputEffect, InputEvent, InputState } from "./input-machine";
import type { MoveCandidate } from "./move-candidates";

export interface BoardInput {
  beginTurn(legalMoves: readonly string[]): void;
  endTurn(): void;
  onMove(orig: Key, dest: Key, promote: boolean): void;
  onSelect(key: Key): void;
  onUnselect(key: Key): void;
  movePromotionDialog(orig: Key, dest: Key): boolean;
  forceMovePromotion(orig: Key, dest: Key): boolean;
}

export interface BoardInputOptions {
  readonly boardView: BoardView;
  readonly humanSeat: Seat;
  readonly submit: (usi: string) => void;
  readonly currentBoard: () => {
    readonly sfen: string;
    readonly lastMove?: string;
  };
}

export function createBoardInput({
  boardView,
  humanSeat,
  submit,
  currentBoard,
}: BoardInputOptions): BoardInput {
  let candidates: readonly MoveCandidate[] = [];
  let state: InputState = { kind: "idle" };

  function applyEffect(effect: InputEffect): void {
    switch (effect.type) {
      case "submit":
        submit(effect.usi);
        return;
      case "selectSecondStep":
        boardView.setInput({
          color: humanSeat,
          dests: new Map([[effect.mid, effect.dests]]),
          selected: effect.mid,
        });
        return;
      case "restore": {
        const { sfen, lastMove } = currentBoard();
        boardView.setPosition(sfen, lastMove);
        boardView.setInput({
          color: humanSeat,
          dests: firstStepDests(candidates),
        });
        return;
      }
      case "none":
        return;
    }
  }

  function handle(event: InputEvent): void {
    const next = stepInput(state, event, candidates);
    state = next.state;
    queueMicrotask(() => applyEffect(next.effect));
  }

  function isPromotionChoice(
    expected: "forced" | "optional",
    orig: Key,
    dest: Key,
  ): boolean {
    return (
      state.kind === "idle" &&
      promotionChoice(candidates, orig, dest) === expected
    );
  }

  return {
    beginTurn(legalMoves): void {
      candidates = parseMoveCandidates(legalMoves);
      state = { kind: "idle" };
      boardView.setInput({
        color: humanSeat,
        dests: firstStepDests(candidates),
      });
    },
    endTurn(): void {
      state = { kind: "idle" };
      boardView.setInput(undefined);
    },
    onMove(orig, dest, promote): void {
      handle({ type: "moved", orig, dest, promote });
    },
    onSelect(key): void {
      handle({ type: "select", key });
    },
    onUnselect(key): void {
      handle({ type: "unselect", key });
    },
    movePromotionDialog(orig, dest): boolean {
      return isPromotionChoice("optional", orig, dest);
    },
    forceMovePromotion(orig, dest): boolean {
      return isPromotionChoice("forced", orig, dest);
    },
  };
}
