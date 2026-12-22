import { useEffect } from "react";
import type { GameState } from "./room";

/**
 * مفتاح «جا دورك»: يتغير كل ما يجي دور هذا اللاعب في شي يسويه بنفسه،
 * و null لو مو دوره. الجوال يهتز مع كل مفتاح جديد.
 */
export function turnKey(game: GameState | null | undefined, myId: string | null): string | null {
  if (!game || !myId) return null;
  switch (game.kind) {
    case "draw":
      return game.phase === "choose" && game.drawerId === myId ? `draw-${game.round}` : null;
    case "taboo":
      return game.phase === "ready" && game.describerId === myId ? `taboo-${game.turn}` : null;
    case "codenames":
      return game.phase === "clue" && game.spymasters[game.turn] === myId
        ? `cn-${game.gameId}-${game.turn}-${game.revealed.filter(Boolean).length}`
        : null;
    case "mafia":
      // كل اللي عايشين يهتزون مع الليل، عشان ما يبان مين له دور
      return game.phase === "night" && game.alive.includes(myId) ? `mafia-${game.round}` : null;
    case "outsider":
      return game.phase === "ask" && game.ask?.from === myId
        ? `out-${game.round}-${game.ask.to}`
        : null;
    case "top10":
      // لحاله: يهتز لما يجي دوره (في الفرق كل الفريق يجاوب، فما نهز)
      return game.phase === "guess" && !game.teams && game.turn === myId ? `top10-${game.listId}-${game.turnNo}` : null;
    default:
      return null;
  }
}

/** يهز الجوال لما يجي دور اللاعب (لو الجوال يدعم الاهتزاز) */
export function useTurnBuzz(game: GameState | null | undefined, myId: string | null) {
  const key = turnKey(game, myId);
  useEffect(() => {
    if (!key) return;
    try {
      navigator.vibrate?.([180, 90, 180]);
    } catch {
      /* بعض المتصفحات ما تسمح */
    }
  }, [key]);
}
