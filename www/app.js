import { game, lesson, move, total, value } from "./game.js";
import { bot } from "./bot.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog"),
  ls = localStorage;
const native = window.Capacitor?.isNativePlatform();
if (!native && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");
let mode = ls.learned ? "menu" : "lesson",
  g = lesson(),
  me = 0,
  picked = null,
  sign = 1,
  timer,
  toastTimer,
  rows = [],
  online,
  busy = false,
  error = "",
  hidden = false;
const paths = {
  menu: "M4 6H20M4 12H16M4 18H20",
  help: "M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17v.1 M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0",
  bot: "M5 10a7 7 0 0 1 14 0v7l-4 4H9l-4-4z M5 10h14M9 14h.1M15 14h.1",
  user: "M3 21a9 8 0 0 1 18 0 M16 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0",
  net: "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20q9-10 0-20",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  close: "M5 5l14 14M19 5L5 19",
  book: "M12 6Q6 3 2 5v14q5-2 10 0q5-2 10 0V5q-5-2-10 1v13",
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const btn = (id, label, cls = "", off = false) =>
  `<button data-id="${id}" class="${cls}" ${off ? "disabled" : ""}>${label}</button>`;
const header = () =>
  `<header>${btn("menu", icon("menu") + "<span>Меню</span>", "square")}<b class="brand"><i></i>ORBIT <em>20</em></b>${btn("help", icon("help") + "<span>Правила</span>", "square")}</header>`;
const name = (p) =>
  mode === "local"
    ? "Игрок " + (p + 1)
    : p === me
      ? "Вы"
      : mode === "online"
        ? "Соперник"
        : "Вега";
const ended = () => g.wins.includes(3);
const mine = () => g.turn === me && g.result === null;
function message(t) {
  $("#toast").textContent = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").textContent = ""), 3500);
}
function reset() {
  picked = null;
  sign = 1;
}
function start(m, fresh = false) {
  clearTimeout(timer);
  mode = m;
  me = 0;
  hidden = false;
  reset();
  if (m === "lesson") g = lesson();
  if (["ai", "local"].includes(m)) {
    g =
      !fresh && ls[m] && !JSON.parse(ls[m]).wins.includes(3)
        ? JSON.parse(ls[m])
        : game();
    ls[m] = JSON.stringify(g);
    if (m === "local") {
      me = g.turn;
      hidden = true;
    }
  }
  render();
}
function menu() {
  const entry = (id, k, title, sub) =>
    btn(
      id,
      icon(k) +
        "<div>" +
        title +
        "<small>" +
        sub +
        "</small></div>" +
        icon("arrow"),
      "entry",
    );
  const resume = (m) => ls[m] && !JSON.parse(ls[m]).wins.includes(3);
  main.innerHTML =
    header() +
    `<section class="home"><label>КАРТОЧНАЯ ДУЭЛЬ</label><h1>Орбита 20</h1>
 ${entry("ai", "bot", resume("ai") ? "Продолжить с Вегой" : "Против Веги", resume("ai") ? "Сохранённый матч" : "Игра с ИИ")}
 ${entry("local", "user", resume("local") ? "Продолжить вдвоём" : "Вдвоём", "На одном телефоне")}
 ${entry("lobby", "net", "Онлайн", "Поиск соперника и игра по коду")}
 ${entry("lesson", "book", "Обучение", "Пробный раунд")}
 </section>`;
}
function card(c, hand = false) {
  const type =
    typeof c === "number"
      ? "base"
      : c.startsWith("+")
        ? "plus"
        : c.startsWith("-")
          ? "minus"
          : "flex";
  const cls =
    "card " +
    type +
    (hand && c === picked ? " selected" : "") +
    (hand && mode === "lesson" && c === "+4" && !picked ? " hint" : "");
  const inner = "<strong>" + String(c).replace("-", "−") + "</strong><i></i>";
  return hand
    ? btn(
        "pick" + c,
        inner,
        cls,
        !mine() || g.board[me].length >= 9 || (mode === "lesson" && c !== "+4"),
      )
    : '<div class="' + cls + '">' + inner + "</div>";
}
function player(p) {
  const self = p === me,
    t = total(g, p) + (self ? value(g, picked, sign) : 0);
  return `<section class="player ${self ? "self" : "rival"}">
 <div class="info">${icon(self || ["local", "online"].includes(mode) ? "user" : "bot")}<b>${name(p)}</b><div class="dots">${[0, 1, 2].map((n) => '<i class="' + (n < g.wins[p] ? "won" : "") + '"></i>').join("")}</div>
 ${g.stood[p] && g.result === null ? "<label>ПАС</label>" : ""}
 <strong class="${t > 20 ? "bust" : ""}">${t}<small> / 20</small></strong></div>
 <div class="board" style="--count:${Math.max(5, g.board[p].length)}">${g.board[p].map((c) => card(c)).join("")}${g.board[p].length < 5 ? '<div class="slot">✧</div>'.repeat(5 - g.board[p].length) : ""}</div></section>`;
}
function render() {
  clearTimeout(timer);
  if (mode === "menu") return menu();
  if (mode === "lobby") return lobby();
  const teach = mode === "lesson",
    done = g.result !== null,
    ai = mode === "ai" && g.turn === 1;
  if (hidden) {
    main.innerHTML =
      header() +
      '<section class="home"><label>ПЕРЕДАЙТЕ ТЕЛЕФОН</label><h1>' +
      name(me) +
      "</h1>" +
      btn("show", "Открыть карты", "primary") +
      "</section>";
    return;
  }
  const t = total(g, me) + value(g, picked, sign);
  const status = done
    ? ended()
      ? "Матч окончен"
      : "Итог раунда"
    : mine()
      ? "Ваш ход"
      : ai
        ? "Вега думает…"
        : "Ход соперника";
  const note = teach
    ? picked
      ? "Теперь у вас 20. Нажмите «Пас», чтобы закрепить результат."
      : "У вас 16, у Веги 18. Выберите +4, чтобы набрать ровно 20."
    : picked
      ? picked.startsWith("±")
        ? btn(
            "flip",
            "Сменить знак • " + (sign === 1 ? "+" : "−") + picked.slice(1),
            "flip",
          )
        : picked === "↑" || picked === "↓"
          ? "Половина последней карты с округлением вверх."
          : "Карта уйдёт из руки до конца матча."
      : t > 20
        ? "Перебор! Снизьте сумму или уступите раунд."
        : mine()
          ? "Можно добавить одну карту из руки."
          : "";
  const winner =
    g.result === -1
      ? "Ничья"
      : g.result === me
        ? "Вы победили"
        : name(g.result) + " побеждает";
  main.innerHTML =
    header() +
    `<article>
 <div class="meta"><label>${teach ? "ОБУЧЕНИЕ" : mode === "online" ? "СЕТЬ • " + online.id.slice(-4) : mode === "ai" ? "ПРОТИВ ИИ" : "ВДВОЁМ"}</label><label>РАУНД ${g.round}</label></div>
 ${player(1 - me)}
 <div class="line"><b>${status}</b></div>
 ${player(me)}
 </article><footer>${
   done
     ? `<h2>${winner}</h2><p>${teach ? "Побеждает тот, кто первым выиграет три раунда. Четыре карты в руке даются на весь матч." : g.wins[me] + " : " + g.wins[1 - me]}</p>
 ${teach ? btn("train", "Начать матч с Вегой", "primary") : ended() ? btn(mode === "online" ? "lobby" : "again", mode === "online" ? "К партиям" : "Ещё матч", "primary") : mode === "online" && me !== g.turn ? btn("lobby", "К партиям • ждём соперника") : btn("next", "Следующий раунд", "primary")}`
     : `<div class="note">${teach ? "<label>ЦЕЛЬ • 20 БЕЗ ПЕРЕБОРА</label>" : ""}${note}</div>
 <div class="meta"><label>ВАША РУКА • ${g.hands[me].length}</label>${teach ? btn("skip", "Пропустить", "link") : mode === "online" ? btn("lobby", "К партиям", "link") : "<label>НА ВЕСЬ МАТЧ</label>"}</div>
 <div class="hand">${g.hands[me].map((c) => card(c, true)).join("") || "<small>Карт больше нет</small>"}</div>
 <div class="actions">${btn("go", "Ещё карту", "", teach || !mine() || t >= 20)}${btn("stop", t > 20 ? "Уступить" : "Пас", "primary", !mine() || (teach && !picked))}</div>`
 }</footer>`;
  if (ai && !ended())
    timer = setTimeout(
      () => act(done ? { next: true } : bot(g)),
      done ? 2600 : 950,
    );
}
function act(a) {
  if (mode === "online")
    return request({ op: "play", id: online.id, v: online.v, action: a });
  const old = me;
  move(g, a);
  reset();
  if (mode !== "lesson") ls[mode] = JSON.stringify(g);
  if (mode === "local" && g.result === null) {
    me = g.turn;
    hidden = me !== old;
  }
  render();
}
function help() {
  dialog.innerHTML =
    btn("close", icon("close"), "square") +
    `<h2>Как играть</h2>
 <p>Победите в трёх раундах. Старайтесь подойти к 20 ближе соперника. Перебор проигрывает раунд. Ничья никому не даёт очко.</p>
 <p>Каждый ход вы получаете карту от 1 до 10. В общей колоде по четыре каждого значения. Первый игрок меняется каждый раунд.</p>
 <p>Выберите до одной карты из руки. Повторное нажатие отменяет выбор. Четыре карты даются на весь матч.</p>
 <p>+ и − меняют сумму на 1–6. У ± можно сменить знак. ↑ и ↓ прибавляют или вычитают половину последней карты с округлением вверх.</p>
 <p>«Ещё карту» передаёт ход. «Пас» фиксирует сумму до конца раунда. При 20 пас автоматический. Девять карт без перебора сразу побеждают.</p>` +
    btn("close", "Понятно", "primary");
  dialog.showModal();
}
const cloud = "https://gxhbfxhtsrogkrklajps.supabase.co/functions/v1/orbit";
const endpoint = () => ls.host || cloud;
let listing = false,
  queued = null,
  nextPoll = 0;
function lobby() {
  main.innerHTML =
    header() +
    '<section class="lobby"><h2>Онлайн</h2><p>Ходы сохраняются без таймера. Доступ хранится на этом устройстве. После очистки данных вернуть партии нельзя.</p>' +
    btn("random", "Найти соперника", "primary") +
    btn("invite", "Создать код для друга") +
    '<div class="actions"><input id="code" maxlength="10" placeholder="Код друга">' +
    btn("join", "Войти") +
    '</div><h3>Мои партии</h3><div id="rows"></div><details><summary>Сервер</summary><input id="host" placeholder="https://…">' +
    btn("save", "Подключиться") +
    btn("default", "Вернуться на сервер Orbit 20", "link") +
    "</details></section>";
  $("#host").value = endpoint();

  refresh();
}
function refresh() {
  $("#rows").innerHTML =
    (!endpoint()
      ? "<p>Укажите адрес сервера Orbit 20.</p>"
      : error
        ? "<p>Нет связи с сервером</p>"
        : "") +
      rows
        .map(({ id, g, waiting, code, me, updated }) =>
          waiting
            ? '<div class="waiting">' +
              (code ? "Код • " + code : "Идёт поиск…") +
              btn("cancel" + id, "Отменить", "link") +
              "</div>"
            : btn(
                "open" + id,
                "#" +
                  id.slice(-4) +
                  " · " +
                  g.wins[me] +
                  " : " +
                  g.wins[1 - me] +
                  " · " +
                  (g.wins.includes(3)
                    ? "Завершено"
                    : me === g.turn
                      ? "Ваш ход"
                      : "Ход соперника") +
                  "<small>" +
                  new Date(updated).toLocaleString("ru") +
                  "</small>",
                "match",
              ),
        )
        .join("") || "<small>Здесь появятся ваши матчи</small>";
}
function enter(row) {
  mode = "online";
  online = row;
  g = row.g;
  me = row.me;
  hidden = false;
  reset();
  render();
}
async function request(data = { op: "list" }) {
  if (busy) {
    if (data.op !== "list" && listing && !queued) queued = data;
    else if (data.op !== "list") message("Дождитесь ответа сервера");
    return;
  }
  listing = data.op === "list";
  busy = true;
  try {
    const key = "key:" + endpoint();
    ls[key] ||= Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    const res = await fetch(endpoint() + "/api", {
      method: "POST",
      headers: { Authorization: "Bearer " + ls[key] },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(18000),
    });
    const result = await res.json();
    if (
      res.ok &&
      (!Array.isArray(result) ||
        result.some(
          (r) =>
            !/^[0-9a-f]{16}$/.test(r.id) ||
            (r.code && !/^[A-F0-9]{10}$/.test(r.code)) ||
            /[<>&]/.test(JSON.stringify(r)) ||
            !["number", "undefined"].includes(typeof r.g?.round),
        ))
    )
      throw Error();
    if (!res.ok) {
      if (res.status >= 500) throw Error();
      message(result.error || "Ошибка запроса");
      if (data.op === "play") queued = { op: "list" };
      return;
    }
    rows = result;
    error = "";
    if (mode === "online") {
      const row = rows.find((x) => x.id === online.id);
      if (row && row.v !== online.v) enter(row);
    } else if (mode === "lobby") refresh();
  } catch {
    if (!error || data.op !== "list")
      message("Не удалось связаться с сервером");
    error = "offline";
    if (mode === "lobby") refresh();
  } finally {
    busy = false;
    nextPoll = Date.now() + (error ? 20000 : 5000);
    if (queued) {
      const next = queued;
      queued = null;
      request(next);
    }
  }
}
function poll(force = false) {
  if (document.hidden || !["lobby", "online"].includes(mode) || busy) return;
  if (!force) {
    if (Date.now() < nextPoll) return;
    if (!error && mode === "online" && (g.turn === me || ended())) return;
    if (
      !error &&
      mode === "lobby" &&
      !rows.some(
        (r) => r.waiting || (!r.g.wins.includes(3) && r.me !== r.g.turn),
      )
    )
      return;
  }
  request();
}
setInterval(() => poll(), 1000);
document.addEventListener("visibilitychange", () => poll(true));
window.addEventListener("online", () => poll(true));
document.addEventListener("click", (e) => {
  const id = e.target.closest("button")?.dataset.id;
  if (!id) return;
  if (id === "help") return help();
  if (id === "close") return dialog.close();
  if (id === "skip" || id === "menu") {
    ls.learned = "1";
    return start("menu");
  }
  if (id === "train") {
    ls.learned = "1";
    return start("ai");
  }
  if (["lesson", "local", "ai", "lobby"].includes(id)) {
    start(id);
    if (id === "lobby") request();
    return;
  }
  if (id === "again") return start(mode, true);
  if (id === "show") {
    hidden = false;
    return render();
  }
  if (id === "next") return act({ next: true });
  if (id === "flip") {
    sign *= -1;
    return render();
  }
  if (id.startsWith("pick")) {
    picked = id.slice(4) === picked ? null : id.slice(4);
    sign = 1;
    return render();
  }
  if (["go", "stop"].includes(id))
    return act({ card: picked, sign, stop: id === "stop" });
  if (id === "save" || id === "default") {
    if (busy) return message("Дождитесь обновления");
    try {
      const url = new URL(id === "default" ? cloud : $("#host").value.trim());
      if (url.protocol !== "https:" && url.origin !== location.origin)
        throw Error();
      if (url.href.replace(/\/$/, "") === cloud) delete ls.host;
      else ls.host = url.origin;
      $("#host").value = endpoint();
      rows = [];
      refresh();
      request();
    } catch {
      message("Нужен адрес HTTPS");
    }
    return;
  }
  if (id.startsWith("open"))
    return enter(rows.find((r) => r.id === id.slice(4)));
  if (id.startsWith("cancel"))
    return request({ op: "cancel", id: id.slice(6) });
  request({ op: id, code: $("#code").value.trim().toUpperCase() });
});
render();
