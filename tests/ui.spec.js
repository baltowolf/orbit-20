import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 360, height: 740 } });
test("tutorial, AI, private pass and play, online invite", async ({
  page,
  browser,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (id) => page.locator('[data-id="' + id + '"]').click();
  // Use the isolated SQLite backend, never the public queue in CI.
  const local = () => {
    localStorage.host = location.origin;
  };
  await page.addInitScript(local);
  await page.goto("/");
  await click("pick+4");
  await click("stop");
  await expect(page.locator("h2")).toHaveText("Вы победили");
  await click("train");
  await expect(page.locator(".line")).toContainText("Ваш ход");
  await click("stop");
  await expect(page.locator("h2")).toBeVisible({ timeout: 15000 });
  await click("menu");
  await click("local");
  await expect(page.locator(".hand")).toHaveCount(0);
  await click("show");
  await click("go");
  await expect(page.locator(".hand")).toHaveCount(0);
  await click("menu");
  await click("lobby");
  await click("invite");
  const code = (await page.locator(".waiting").innerText()).match(
    /[A-F0-9]{10}/,
  )[0];
  const friend = await browser.newPage();
  await friend.addInitScript(local);
  await friend.goto(page.url());
  for (const id of ["skip", "lobby"])
    await friend.locator('[data-id="' + id + '"]').click();
  await friend.fill("#code", code);
  await friend.locator('[data-id="join"]').click();
  await friend.locator(".match").click();
  await page.locator(".match").click();
  const first = (await page.locator(".line").innerText()).includes("Ваш ход")
    ? page
    : friend;
  await first.locator('[data-id="stop"]').click();
  await expect(first.locator(".line")).toContainText("Ход соперника");
  await friend.close();
  expect(errors).toEqual([]);
});
