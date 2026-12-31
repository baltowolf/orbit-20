import test from "node:test";
import assert from "node:assert/strict";
import { game, move, total, lesson, value } from "../www/game.js";
import { bot, policy } from "../www/bot.js";
test("lesson, alternating starts and hand conservation", () => {
  const g = lesson();
  move(g, { card: "+4", stop: true, sign: 1 });
  assert.equal(g.result, 0);
  move(g, { next: true });
  assert.equal(g.turn, 1);
  assert.equal(g.hands[0].length, 3);
  assert.deepEqual(g.wins, [1, 0]);
});
test("bust, tie, ninth card, sign and rounding", () => {
  const g = lesson();
  assert.equal(value(g, "↑"), 5);
  assert.equal(value(g, "±2", -1), -2);
  assert.equal(move(lesson(), { card: "±2", sign: 1, stop: true }).result, -1);
  g.board[0] = [10, 9, 5];
  assert.equal(move(g, { card: "-3", sign: 1, stop: false }).result, 1);
  const nine = lesson();
  nine.board[0] = Array(9).fill(1);
  assert.equal(move(nine, { stop: false }).result, 0);
});
test("AI takes certain win, rescues bust and ignores hidden information", () => {
  const g = lesson();
  assert.equal(bot(g).card, "+4");
  g.board[0] = [10, 10, 3];
  assert.equal(bot(g).card, "-3");
  const rng = () => 0.31;
  const a = bot(g, 10, rng);
  g.hands[1] = ["+1", "-1"];
  g.deck = [];
  assert.deepEqual(bot(g, 10, rng), a);
});
test("1000 complete matches with symmetric policies", () => {
  let seed = 5,
    first = 0;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1000; i++) {
    const g = game(rng),
      starter = g.starter;
    let n = 0;
    while (!g.wins.includes(3)) {
      assert.ok(++n < 300);
      move(g, g.result === null ? policy(g) : { next: true }, rng);
      for (const p of [0, 1]) {
        assert.equal(g.used[p].length + g.hands[p].length, 4);
        assert.ok(g.board[p].length <= 9 && Number.isFinite(total(g, p)));
      }
    }
    first += Number(g.wins[starter] === 3);
  }
  console.log("Starting player wins:", first);
  assert.ok(first > 400 && first < 600);
});
