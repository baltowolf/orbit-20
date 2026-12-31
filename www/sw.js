const key = "orbit-2";
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((c) =>
        c.addAll([
          "./",
          "index.html",
          "ui.css",
          "app.js",
          "game.js",
          "bot.js",
          "orbit.png",
          "icon192.png",
          "icon512.png",
          "app.webmanifest",
          "latin.woff2",
          "cyrillic.woff2",
        ]),
      ),
  );
self.onfetch = (e) => {
  if (
    e.request.method === "GET" &&
    new URL(e.request.url).origin === location.origin
  )
    e.respondWith(
      caches
        .open(key)
        .then((c) => c.match(e.request))
        .then((hit) => hit || fetch(e.request)),
    );
};
self.onactivate = (e) => e.waitUntil(caches.delete("orbit-1"));
