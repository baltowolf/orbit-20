export const pool = [
  "+1",
  "+2",
  "+3",
  "+4",
  "+5",
  "+6",
  "-1",
  "-2",
  "-3",
  "-4",
  "-5",
  "-6",
  "±1",
  "±2",
  "±3",
  "±4",
  "±5",
  "±6",
  "↑",
  "↓",
];
export function shuffle(a, random = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function game(random = Math.random) {
  const starter = Math.floor(random() * 2);
  return deal(
    {
      starter,
      wins: [0, 0],
      round: 1,
      used: [[], []],
      hands: [0, 1].map(() => shuffle(pool, random).slice(0, 4)),
    },
    random,
  );
}
function deal(g, random) {
  g.deck = shuffle(
    Array.from({ length: 40 }, (_, i) => 1 + (i % 10)),
    random,
  );
  g.board = [[], []];
  g.stood = [false, false];
  g.turn = g.starter;
  g.result = null;
  draw(g);
  return g;
}
function draw(g) {
  g.board[g.turn].push(g.deck.pop());
}
export const total = (g, p) => g.board[p].reduce((a, b) => a + Number(b), 0);
export function value(g, c, sign = 1) {
  if (!c) return 0;
  if (c === "↑" || c === "↓")
    return Math.ceil(Number(g.board[g.turn].at(-1)) / 2) * (c === "↑" ? 1 : -1);
  return c.startsWith("±") ? sign * Number(c.slice(1)) : Number(c);
}
export function move(g, a, random = Math.random) {
  if (g.wins.includes(3)) throw Error("Матч окончен");
  if (g.result !== null) {
    if (!a.next) throw Error("Раунд окончен");
    g.starter = 1 - g.starter;
    g.round++;
    return deal(g, random);
  }
  const p = g.turn,
    q = 1 - p,
    h = g.hands[p],
    b = g.board[p];
  if (
    typeof a.stop !== "boolean" ||
    (a.card != null &&
      (!h.includes(a.card) || b.length >= 9 || ![1, -1].includes(a.sign)))
  )
    throw Error("Недопустимый ход");
  if (a.card != null) {
    const n = value(g, a.card, a.sign);
    b.push(n > 0 ? "+" + n : String(n));
    g.used[p].push(a.card);
    h.splice(h.indexOf(a.card), 1);
  }
  const t = total(g, p);
  g.stood[p] = a.stop || t >= 20;
  if (t > 20) g.result = q;
  else if (b.length === 9) g.result = p;
  else if (g.stood.every(Boolean))
    g.result = t === total(g, q) ? -1 : t > total(g, q) ? p : q;
  if (g.result !== null) {
    if (g.result >= 0) g.wins[g.result]++;
    g.turn = 1 - g.starter;
  } else {
    if (!g.stood[q]) g.turn = q;
    draw(g);
  }
  return g;
}
export function options(g) {
  const p = g.turn,
    t = total(g, p),
    a = [];
  for (const card of [null, ...(g.board[p].length < 9 ? g.hands[p] : [])]) {
    for (const sign of card?.startsWith("±") ? [1, -1] : [1]) {
      const score = t + value(g, card, sign);
      if (score < 20) a.push({ card, sign, stop: false });
      if (score >= 14 || g.stood[1 - p] || g.board[p].length === 8 || !card)
        a.push({ card, sign, stop: true });
    }
  }
  return a;
}
export function lesson() {
  const g = game();
  Object.assign(g, {
    starter: 0,
    turn: 0,
    board: [
      [7, 9],
      [10, 8],
    ],
    stood: [false, true],
    hands: [["+4", "-3", "±2", "↑"], []],
  });
  return g;
}
