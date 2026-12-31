import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import { game, move } from "./www/game.js";

const db = new DatabaseSync(process.env.DB || "orbit.sqlite");
db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,a TEXT,b TEXT,code TEXT UNIQUE,state TEXT,v INTEGER,updated INTEGER);
 CREATE INDEX IF NOT EXISTS player1 ON games(a);
 CREATE INDEX IF NOT EXISTS player2 ON games(b);`);
const query = (s) => db.prepare(s);
const rng = () => randomInt(2 ** 32) / 2 ** 32;
function api(user, data) {
  const { op, id, code, v, action } = data;
  const now = Date.now();
  const list = () =>
    query("SELECT * FROM games WHERE a=? OR b=? ORDER BY updated DESC")
      .all(user, user)
      .map((row) => {
        const me = row.a === user ? 0 : 1,
          g = JSON.parse(row.state);
        if (!row.b)
          return {
            id: row.id,
            me,
            v: row.v,
            updated: row.updated,
            waiting: true,
            code: row.code,
          };
        delete g.deck;
        g.hands[1 - me] = g.hands[1 - me].map(() => null);
        return {
          id: row.id,
          me,
          g,
          v: row.v,
          updated: row.updated,
          waiting: !row.b,
          code: row.b ? null : row.code,
        };
      });
  if (op === "list") return list();
  if (op === "random" || op === "invite" || op === "join") {
    if (op === "join" && !/^[A-F0-9]{10}$/.test(code))
      throw Error("Проверьте код");
    const row =
      op === "random"
        ? query(
            "SELECT * FROM games WHERE b IS NULL AND code IS NULL AND a<>? ORDER BY random() LIMIT 1",
          ).get(user)
        : op === "join"
          ? query(
              "SELECT * FROM games WHERE b IS NULL AND code=? AND a<>?",
            ).get(code, user)
          : null;
    if (row)
      query("UPDATE games SET b=?,v=v+1,updated=? WHERE id=?").run(
        user,
        now,
        row.id,
      );
    else {
      if (op === "join") throw Error("Код недоступен");
      if (
        query("SELECT count(*) n FROM games WHERE a=? AND b IS NULL").get(user)
          .n >= 10
      )
        throw Error("Уже 10 заявок");
      query("INSERT INTO games VALUES(?,?,NULL,?,?,0,?)").run(
        randomBytes(8).toString("hex"),
        user,
        op === "invite" ? randomBytes(5).toString("hex").toUpperCase() : null,
        JSON.stringify(game(rng)),
        now,
      );
    }
  } else if (op === "cancel")
    query("DELETE FROM games WHERE a=? AND id=? AND b IS NULL").run(user, id);
  else if (op === "play") {
    const row = query(
      "SELECT * FROM games WHERE id=? AND b IS NOT NULL AND (a=? OR b=?)",
    ).get(id, user, user);
    if (!row || row.v !== v) throw Error("Обновите матч");
    const g = JSON.parse(row.state);
    if (g.turn !== (row.a === user ? 0 : 1)) throw Error("Ход соперника");
    move(g, action, rng);
    query("UPDATE games SET state=?,v=v+1,updated=? WHERE id=?").run(
      JSON.stringify(g),
      now,
      id,
    );
  } else throw Error("Неизвестный запрос");
  return list();
}
const types = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  svg: "image/svg+xml",
  png: "image/png",
  webmanifest: "application/manifest+json",
  woff2: "font/woff2",
};
const limits = new Map();
setInterval(() => limits.clear(), 60000).unref();
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.url === "/api") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Authorization,Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
    res.setHeader("Content-Type", "application/json");
    if (req.method === "OPTIONS") return res.end();
    try {
      const token = req.headers.authorization || "";
      if (req.method !== "POST" || !/^Bearer [a-f0-9]{64}$/.test(token))
        throw Error("Нет ключа");
      const ip = req.socket.remoteAddress;
      limits.set(ip, (limits.get(ip) || 0) + 1);
      if (limits.get(ip) > 600) throw Error("Подождите минуту");
      let body = "";
      for await (const part of req) {
        body += part;
        if (body.length > 2048) throw Error("Слишком большой запрос");
      }
      const user = createHash("sha256").update(token).digest("hex");
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = api(user, JSON.parse(body));
        db.exec("COMMIT");
        return res.end(JSON.stringify(result));
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    } catch (e) {
      res.statusCode = 400;
      return res.end(
        JSON.stringify({ error: e.code ? "Ошибка сервера" : e.message }),
      );
    }
  }
  const file = req.url === "/" ? "index.html" : req.url.slice(1);
  try {
    if (!/^[a-z0-9-]+\.(html|js|css|svg|png|woff2|webmanifest)$/.test(file))
      throw Error();
    const bytes = readFileSync(new URL("./www/" + file, import.meta.url));
    res.setHeader("Content-Type", types[file.split(".")[1]]);
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}).listen(process.env.PORT || 3080, () => console.log("Orbit 20 ready"));
