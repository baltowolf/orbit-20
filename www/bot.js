import { pool, shuffle, total, value, options, move } from "./game.js";

// Fast policy for simulated turns. Reserve flexible cards for later rounds.
const cost = (c) => (!c ? 0 : c.startsWith("±") ? 0.22 : 0.14);
export function policy(g) {
  const p = g.turn,
    q = 1 - p,
    r = total(g, q),
    t = total(g, p);
  let best = -Infinity,
    choice;
  for (const a of options(g)) {
    const s = t + value(g, a.card, a.sign);
    let u =
      s > 20
        ? -3
        : g.board[p].length === 8 && a.card
          ? 3
          : a.stop
            ? g.stood[q]
              ? Math.sign(s - r) * 2
              : (s - 18) * 0.65
            : s <= 12
              ? 0.15
              : s <= 16
                ? 0
                : -0.38 * (s - 16);
    if (g.stood[q] && s < r && !a.stop && s <= 20)
      u = 0.35 - Math.abs(14 - s) * 0.02;
    u -= cost(a.card);
    if (u > best) {
      best = u;
      choice = a;
    }
  }
  return choice;
}

// Reconstruct unseen cards from public history. Compare moves on identical samples.
export function bot(g, samples = 140, rng = Math.random) {
  const p = g.turn,
    q = 1 - p;
  const deck = Array.from({ length: 40 }, (_, i) => 1 + (i % 10));
  for (const n of g.board.flat())
    if (typeof n === "number") deck.splice(deck.indexOf(n), 1);
  const hidden = pool.filter((c) => !g.used[q].includes(c));
  const actions = options(g),
    scores = actions.map(() => 0);
  for (let i = 0; i < samples; i++) {
    const future = shuffle(deck, rng),
      hand = shuffle(hidden, rng).slice(0, 4 - g.used[q].length);
    actions.forEach((a, j) => {
      const s = {
        ...g,
        deck: future.slice(),
        board: g.board.map((x) => x.slice()),
        stood: g.stood.slice(),
        wins: g.wins.slice(),
        used: g.used.map((x) => x.slice()),
        hands: g.hands.map((x, k) => (k === q ? hand.slice() : x.slice())),
      };
      move(s, a);
      while (s.result === null) move(s, policy(s));
      const win = s.result === p ? 1 : s.result === q ? -1 : 0;
      const reserve = (k) => s.hands[k].reduce((v, c) => v + cost(c), 0);
      scores[j] +=
        win + (s.wins.includes(3) ? win * 0.4 : reserve(p) - reserve(q));
    });
  }
  return actions[scores.indexOf(Math.max(...scores))];
}
