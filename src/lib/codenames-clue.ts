import { normalizeAnswer } from "./answer-match";

/** التلميح ما يصير كلمة من اللوحة (ولا جزء منها ولا هي جزء منه) وهي للحين مخفية */
export function clueHitsBoard(clue: string, words: string[], revealed: (unknown | null)[]) {
  const c = normalizeAnswer(clue);
  if (!c) return null;
  return (
    words.find((w, i) => {
      if (revealed[i] != null) return false;
      const n = normalizeAnswer(w);
      return n === c || (c.length >= 3 && n.includes(c)) || (n.length >= 3 && c.includes(n));
    }) ?? null
  );
}
