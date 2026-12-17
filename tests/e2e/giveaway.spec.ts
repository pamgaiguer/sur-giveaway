import { test, expect } from "@playwright/test";
const post = {
  media: {
    id: "1",
    permalink: "https://www.instagram.com/p/ABC/",
    caption: "Sorteio de ingressos",
  },
  importedAt: "2026-09-29T12:00:00Z",
  comments: ["ana", "bia", "caio", "dani"].map((username, i) => ({
    id: String(i),
    username,
    text: `Quero ir ao show @amigo${i}`,
    mentionedUsers: [`amigo${i}`],
  })),
};
test("importação, filtros, sorteio, exportação e seleção manual", async ({
  page,
}) => {
  await page.route("**/api/instagram/post", (route) =>
    route.fulfill({ json: post }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /A sorte também/ }),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/sur-${page.viewportSize()?.width}.png`,
    fullPage: true,
  });
  await page.getByLabel("Link do post do Instagram").fill(post.media.permalink);
  await page.getByLabel("Blacklist manual").fill("@ana");
  await page.getByLabel("Exigir @menções").check();
  await page.getByRole("button", { name: "Carregar comentários" }).click();
  await expect(page.getByLabel("Blacklist manual")).toHaveValue("");
  await expect(page.getByLabel("Exigir @menções")).not.toBeChecked();
  await expect(
    page.getByLabel("Ignorar comentários duplicados idênticos"),
  ).not.toBeChecked();
  await expect(
    page.getByLabel("Ignorar comentários do @sempreumrock"),
  ).not.toBeChecked();
  await expect(
    page.getByText("Post encontrado", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Incluir @ana no sorteio")).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "SORTEAR 🤘", exact: true }),
  ).toBeDisabled();
  for (const name of ["ana", "bia", "caio"])
    await page.getByLabel(`Incluir @${name} no sorteio`).check();
  await page.getByLabel("Blacklist manual").fill("@dani");
  await expect(page.getByText("Na blacklist")).toBeVisible();
  await expect(page.getByLabel("Incluir @dani no sorteio")).toBeDisabled();
  await expect(page.getByText("3 selecionados", { exact: false })).toBeVisible();
  await page.getByLabel("Pesquisar participante por username").fill("ana");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByLabel("Pesquisar participante por username").fill("");
  await page.getByRole("button", { name: "SORTEAR 🤘", exact: true }).click();
  await expect(page.getByLabel("Blacklist manual")).toBeDisabled();
  await expect(page.getByLabel("Incluir @ana no sorteio")).toBeDisabled();
  await expect(
    page.getByText("SORTEIO — RESULTADO FINAL", { exact: true }),
  ).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar JSON" }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  let raw = "";
  for await (const chunk of stream!) raw += chunk.toString();
  const result = JSON.parse(raw);
  expect(result.mode).toBe("random");
  expect(result.winners).toHaveLength(1);
  expect(result.alternates).toEqual([]);
  expect(["ana", "bia", "caio"]).toContain(result.winners[0].username);
  expect(result.snapshot.blacklist).toEqual(["dani"]);
  await page.getByRole("button", { name: "Novo sorteio" }).click();
  await expect(page.getByLabel("Blacklist manual")).toBeEnabled();
  await expect(
    page.getByLabel(`Incluir @${result.winners[0].username} no sorteio`),
  ).not.toBeChecked();
  await expect(page.getByText("2 selecionados", { exact: false })).toBeVisible();
  await page.getByLabel("Incluir @ana no sorteio").check();
  await page.getByText("Configurações avançadas", { exact: true }).click();
  await page.getByLabel("Pesquisar participante para curadoria").fill("ana");
  await page.getByRole("button", { name: /Selecionar @ana/ }).click();
  await expect(page.locator(".reveal h2")).toHaveText("@ana");
  await expect(page.locator(".reveal .badge")).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel("Blacklist manual")).toHaveValue("@dani");
  await expect(page.getByText("Post encontrado", { exact: true })).toHaveCount(
    0,
  );
});
test("mobile sem overflow e estado de erro", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/instagram/post", (route) =>
    route.fulfill({
      status: 401,
      json: { error: "O token expirou ou é inválido." },
    }),
  );
  await page.goto("/");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/sur-${page.viewportSize()?.width}.png`,
    fullPage: true,
  });
  await page.getByLabel("Link do post do Instagram").fill(post.media.permalink);
  await page.getByRole("button", { name: "Carregar comentários" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "token expirou" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "SORTEAR 🤘", exact: true }),
  ).toBeDisabled();
});
