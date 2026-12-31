import { game, move } from "../www/game.js";
import { policy, bot } from "../www/bot.js";
let seed = 51,
  wins = 0;
const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 200; i++) {
  const g = game(rng);
  while (!g.wins.includes(3))
    move(
      g,
      g.result !== null
        ? { next: true }
        : g.turn === 0
          ? bot(g, 50, rng)
          : policy(g),
      rng,
    );
  wins += Number(g.wins[0] === 3);
}
console.log("Bot vs heuristic:", wins, "/200");
