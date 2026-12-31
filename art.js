import { chromium } from "playwright";
import { readdirSync, copyFileSync } from "node:fs";
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<style>*{margin:0}</style><canvas></canvas>");
async function paint(size, file, fn) {
  await page.setViewportSize({ width: size, height: size });
  await page.evaluate((n) => {
    const el = document.querySelector("canvas");
    el.width = el.height = n;
    window.c = el.getContext("2d");
    c.scale(n / 1000, n / 1000);
  }, size);
  await page.evaluate(fn);
  await page.screenshot({ path: file });
}
await paint(1400, "www/orbit.png", () => {
  c.fillStyle = "#060b1b";
  c.fillRect(0, 0, 1000, 1000);
  function glow(x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  let seed = 13;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 650; i++) {
    const x = rand() * 1000,
      y = 680 - x * 0.41 + (rand() - 0.5) * 250 + 55 * Math.sin(x / 100);
    glow(x, y, rand() * 155, rand() < 0.52 ? "#29136212" : "#12427912");
  }
  for (let i = 0; i < 1900; i++) {
    const x = rand() * 1000,
      y = rand() * 1000,
      r = rand() ** 7 * 1.6 + 0.32;
    c.fillStyle = "rgba(221,246,255," + (0.3 + 0.7 * rand()) + ")";
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    if (r > 1.7) glow(x, y, 12, "#8dccffaa");
  }
  c.translate(686, 481);
  c.rotate(-0.29);
  glow(0, 0, 380, "#6950ffaa");
  function rings(start) {
    for (let i = 0; i < 180; i++) {
      c.strokeStyle = "rgba(181,215,255," + (0.02 + rand() ** 3 * 0.62) + ")";
      const r = 270 + rand() * 177;
      if ((r > 322 && r < 343) || (r > 395 && r < 427)) continue;
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.18, 0, start, start + Math.PI);
      c.stroke();
    }
  }
  rings(Math.PI);
  c.globalCompositeOperation = "source-over";
  c.save();
  c.beginPath();
  c.arc(0, 0, 201, 0, 7);
  c.clip();
  c.fillStyle = "#6454ad";
  c.fillRect(-210, -210, 420, 420);
  for (let i = 0; i < 1500; i++) {
    const y = rand() * 420 - 210;
    c.strokeStyle = rand() < 0.6 ? "#afdaff19" : "#13084520";
    c.lineWidth = rand() * 5;
    c.beginPath();
    c.moveTo(-210, y);
    c.quadraticCurveTo(0, y + 66, 210, y);
    c.stroke();
  }
  const g = c.createRadialGradient(93, 92, 42, 48, 55, 272);
  [
    "#070b1b",
    "#090d25fa",
    "#111038ee",
    "#25196490",
    "#60d8ff66",
    "#deffff",
  ].forEach((col, i) =>
    g.addColorStop([0, 0.42, 0.68, 0.86, 0.968, 1][i], col),
  );
  c.fillStyle = g;
  c.fillRect(-205, -205, 410, 410);
  c.restore();
  c.globalCompositeOperation = "lighter";
  rings(0);
  glow(-139, -146, 66, "#83ecff");
});
function icon() {
  c.fillStyle = "#091025";
  c.fillRect(0, 0, 1000, 1000);
  c.translate(500, 500);
  c.rotate(-0.5);
  c.strokeStyle = "#58f3de";
  c.lineWidth = 45;
  c.beginPath();
  c.arc(0, 0, 180, 0, 7);
  c.stroke();
  c.strokeStyle = "#fff";
  c.lineWidth = 28;
  c.beginPath();
  c.ellipse(0, 0, 300, 67, 0, -0.8, 4);
  c.stroke();
}
const dir = "android/app/src/main/res/";
for (const n of [192, 512]) await paint(n, "www/icon" + n + ".png", icon);
for (const name of readdirSync(dir)) {
  if (name.startsWith("drawable") && !name.includes("v24"))
    copyFileSync("www/icon512.png", dir + name + "/splash.png");
  if (name.startsWith("mipmap-") && !name.includes("anydpi")) {
    for (const suffix of ["", "_round", "_foreground"])
      await paint(324, dir + name + "/ic_launcher" + suffix + ".png", icon);
  }
}
await browser.close();
