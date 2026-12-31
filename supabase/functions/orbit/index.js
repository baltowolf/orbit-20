import postgres from "npm:postgres@3.4.7";
import { game, move } from "../../../www/game.js";

const db = postgres(Deno.env.get("SUPABASE_DB_URL"), {
  prepare: false,
  max: 2,
  idle_timeout: 10,
  connect_timeout: 8,
});
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization,content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "no-store",
};
const reply = (data, status = 200) => Response.json(data, { headers, status });
const hex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
class GameError extends Error {}

async function list(sql, user) {
  const rows = await sql`select id,a,b,code,state,v,updated from orbit.games
 where a=${user} or b=${user} order by finished, updated desc limit 100`;
  return rows.map(({ id, a, b, code, state: g, v, updated }) => {
    const me = a === user ? 0 : 1;
    const row = { id, me, v, updated: Number(updated), waiting: !b };
    if (!b) return { ...row, code };
    delete g.deck;
    g.hands[1 - me].fill(null);
    return { ...row, g, code: null };
  });
}
async function mutate(sql, user, { op, id, v, code, action }) {
  const now = Date.now();
  if (["invite", "join", "random"].includes(op)) {
    // Serialize pairing, including the case when the queue is empty.
    await sql`select pg_advisory_xact_lock(20810)`;
    const [{ active, pending }] =
      await sql`select count(*) as active,count(*) filter(where b is null) as pending
    from orbit.games where (a=${user} or b=${user}) and not finished`;
    if (Number(active) >= 30) throw new GameError("Уже 30 активных партий");
    if (op === "join") {
      if (typeof code !== "string" || !/^[A-F0-9]{10}$/.test(code))
        throw new GameError("Проверьте код");
      const matched =
        await sql`update orbit.games set b=${user},code=null,v=v+1,updated=${now}
     where code=${code} and b is null and a<>${user} returning id`;
      if (!matched.length) throw new GameError("Код недоступен");
      return;
    }
    if (op === "random") {
      const matched =
        await sql`update orbit.games set b=${user},v=v+1,updated=${now}
    where id=(select id from orbit.games where b is null and code is null and a<>${user}
    order by random() limit 1 for update) and b is null returning id`;
      if (matched.length) return;
    }
    if (Number(pending) >= 10) throw new GameError("Уже 10 заявок");
    const invite = op === "invite" ? hex(bytes(5)).toUpperCase() : null;
    await sql`insert into orbit.games(id,a,code,state,updated)
   values(${hex(bytes(8))},${user},${invite},${sql.json(game(rng))},${now})`;
    return;
  }
  if (typeof id !== "string" || !/^[0-9a-f]{16}$/.test(id))
    throw new GameError("Проверьте матч");
  if (op === "cancel") {
    await sql`delete from orbit.games where a=${user} and id=${id} and b is null`;
    return;
  }
  if (op !== "play" || !action || typeof action !== "object")
    throw new GameError("Неизвестный запрос");
  const [row] =
    await sql`select a,state,v from orbit.games where id=${id} and b is not null
   and (a=${user} or b=${user}) for update`;
  if (!row || row.v !== v) throw new GameError("Обновите матч");
  const g = row.state;
  if (g.turn !== (row.a === user ? 0 : 1)) throw new GameError("Ход соперника");
  try {
    move(g, action, rng);
  } catch {
    throw new GameError("Недопустимый ход");
  }
  await sql`update orbit.games set state=${sql.json(g)},v=v+1,updated=${now},finished=${g.wins.includes(3)} where id=${id}`;
}
const buckets = new Map();
setInterval(() => buckets.clear(), 60000);
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const token = req.headers.get("authorization") || "";
  if (req.method !== "POST" || !/^Bearer [a-f0-9]{64}$/.test(token))
    return reply({ error: "Нет ключа" }, 401);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  buckets.set(ip, (buckets.get(ip) || 0) + 1);
  if (buckets.get(ip) > 180) return reply({ error: "Подождите минуту" }, 429);
  let data;
  try {
    let size = 0,
      body = "";
    const decoder = new TextDecoder();
    for await (const part of req.body) {
      size += part.length;
      if (size > 2048) return reply({ error: "Слишком большой запрос" }, 413);
      body += decoder.decode(part, { stream: true });
    }
    data = JSON.parse(body + decoder.decode());
    if (!data?.op) throw Error();
  } catch {
    return reply({ error: "Проверьте запрос" }, 400);
  }
  const user = hex(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
    ),
  );
  try {
    if (data.op !== "list")
      await db.begin(async (sql) => {
        await mutate(sql, user, data);
      });
    return reply(await list(db, user));
  } catch (e) {
    if (e instanceof GameError) return reply({ error: e.message }, 400);
    console.error("orbit database", e.code || e.name);
    return reply({ error: "Сервер временно недоступен" }, 503);
  }
});
