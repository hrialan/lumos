import { readFile } from "node:fs/promises";
import type {
  APIRequestContext,
  BrowserContext,
  Request,
} from "@playwright/test";
import { expect, test } from "@playwright/test";
import { readCounterFixture } from "../../scripts/counter-fixture.ts";
import { makeAlbum, samplePath } from "./storage-fixture.ts";

const base = "https://hrialan.github.io/lumos/";
const scriptUrl = "https://gc.zgo.at/count.v5.js";
const counterUrl = "https://hrialan-lumos.goatcounter.com/count?";
const marker = "LUMOS_SYNTHETIC_";
const expected = [
  "camera_open",
  "photo_saved",
  "photo_import",
  "album_created",
  "photo_deleted",
  "photo_export",
  "search",
  "retention_changed",
  "install_guide",
  "help_open",
];

async function intercept(
  context: BrowserContext,
  request: APIRequestContext,
  preview: string,
  script: "verified" | "blocked" | "altered" = "verified",
) {
  const bytes = await readCounterFixture();
  const hits: Request[] = [];
  const unexpected: string[] = [];
  const scripts: Request[] = [];
  await context.route("**/*", async (route) => {
    const incoming = route.request();
    const url = incoming.url();
    if (url.startsWith("blob:")) return route.continue();
    if (url.startsWith(base)) {
      const target = new URL(url.slice(base.length), preview).href;
      if (!target.startsWith(preview)) return route.abort();
      return route.fulfill({
        response: await request.get(target, { maxRedirects: 0 }),
      });
    }
    if (url === scriptUrl) {
      scripts.push(incoming);
      if (script === "blocked") return route.abort();
      return route.fulfill({
        body:
          script === "altered"
            ? Buffer.concat([bytes, Buffer.from("\n// altered")])
            : bytes,
        contentType: "application/javascript",
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    }
    if (url.startsWith(counterUrl)) {
      hits.push(incoming);
      return route.fulfill({ status: 204 });
    }
    unexpected.push(url);
    return route.abort();
  });
  return { hits, unexpected, scripts };
}

test.describe("intercepted production analytics", () => {
  test.use({ serviceWorkers: "block", userAgent: "iPhone" });

  test("only the fixed visit and ten allowed events leave the app", async ({
    context,
    page,
    request,
    baseURL,
  }) => {
    const { hits, unexpected, scripts } = await intercept(
      context,
      request,
      baseURL!,
    );
    await page.goto(base + "?secret=" + marker + "URL", {
      referer: "https://example.test/" + marker + "SOURCE",
    });
    await expect.poll(() => hits.length).toBe(1);
    await expect(page.locator("script[data-goatcounter]")).toHaveAttribute(
      "integrity",
      /^sha384-/,
    );
    await page.evaluate(() => {
      document.dispatchEvent(new Event("visibilitychange"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.locator("#help").click();
    await page.locator("#ok").click();
    await page.locator("#settings").click();
    await page.locator("#install-info").click();
    await page.locator("#ok").click();
    await page.locator("#close").click();
    await page.locator("#duration").click();
    await page.locator("#default").selectOption("7");
    await page.locator("#ok").click();
    await makeAlbum(page, marker + "ALBUM");
    await page.locator("#photos").click();
    await page.locator("#query").fill(marker + "SEARCH");
    await page.locator("#query").fill(marker + "SEARCH_MORE");
    await page.locator("#query").fill("");

    const file = {
      name: marker + "FILENAME.png",
      mimeType: "image/png",
      buffer: await readFile(samplePath),
    };
    const picker = page.waitForEvent("filechooser");
    await page.locator("#capture").click();
    await (await picker).setFiles(file);
    await page.locator(".card").click();
    await page.locator("#title").fill(marker + "TITLE");
    await page.locator("#place").fill(marker + "PLACE");
    await page.locator("#note").fill(marker + "NOTE");
    await page.locator("#save").click();
    await expect(page.locator("dialog")).toBeHidden();
    await page.locator(".card").click();
    const download = page.waitForEvent("download");
    await page.locator("#download").click();
    await download;
    await page.locator("#delete").click();
    await page.locator("#no").click();
    await page.locator("#delete").click();
    await page.locator("#yes").click();
    await expect(page.getByText("Aucune photo")).toBeVisible();
    await page.locator("#files").setInputFiles([file, file]);
    await expect(page.locator(".card")).toHaveCount(2);
    await expect.poll(() => hits.length).toBe(11);
    expect(scripts).toHaveLength(1);
    expect(unexpected).toEqual([]);

    const events: string[] = [];
    let visits = 0;
    for (const hit of [...scripts, ...hits]) {
      expect(hit.url()).not.toContain(marker);
      expect(hit.postData()).toBeNull();
      expect(await hit.headerValue("referer")).toBeNull();
      if (hit.url() === scriptUrl) continue;
      const fields = new URL(hit.url()).searchParams;
      expect([...fields.keys()].sort()).toEqual(
        fields.has("e") ? ["b", "e", "p", "rnd"] : ["b", "p", "rnd", "t"],
      );
      expect(fields.get("b")).toMatch(/^(0|15[0-3])$/);
      expect(fields.get("rnd")).toMatch(/^[a-z0-9]+$/);
      if (fields.has("e")) {
        expect(fields.get("e")).toBe("true");
        events.push(fields.get("p") ?? "");
      } else {
        expect(fields.get("p")).toBe("/lumos/");
        expect(fields.get("t")).toBe("Lumos");
        visits++;
      }
    }
    expect(visits).toBe(1);
    expect(events.sort()).toEqual([...expected].sort());
  });

  for (const mode of ["blocked", "altered"] as const) {
    test(`library remains usable when the script is ${mode}`, async ({
      context,
      page,
      request,
      baseURL,
    }) => {
      const { hits, unexpected, scripts } = await intercept(
        context,
        request,
        baseURL!,
        mode,
      );
      await page.goto(base);
      await expect.poll(() => scripts.length).toBe(1);
      const file = {
        name: marker + "FILENAME.png",
        mimeType: "image/png",
        buffer: await readFile(samplePath),
      };
      await page.locator("#files").setInputFiles(file);
      await expect(page.locator(".card")).toHaveCount(1);
      await page.locator("#query").fill(marker);
      await page.locator(".card").click();
      const download = page.waitForEvent("download");
      await page.locator("#download").click();
      await download;
      expect(hits).toEqual([]);
      expect(unexpected).toEqual([]);
    });
  }

  test("offline interactions are discarded and never replayed after reconnecting", async ({
    context,
    page,
    request,
    baseURL,
  }) => {
    const { hits, unexpected } = await intercept(context, request, baseURL!);
    await page.goto(base);
    await expect.poll(() => hits.length).toBe(1);
    await context.setOffline(true);
    await page.waitForFunction(() => !navigator.onLine);
    await page.locator("#help").click();
    await page.locator("#ok").click();
    await page.locator("#query").fill(marker + "OFFLINE_SEARCH");
    await page.locator("#query").fill("");
    await context.setOffline(false);
    await page.waitForFunction(() => navigator.onLine);
    await page.locator("#help").click();
    await page
      .locator(".uses img")
      .evaluateAll((images) =>
        Promise.all(
          images.map((image) => (image as HTMLImageElement).decode()),
        ),
      );
    await expect.poll(() => hits.length).toBe(2);
    expect(hits.map((hit) => new URL(hit.url()).searchParams.get("p"))).toEqual(
      ["/lumos/", "help_open"],
    );
    expect(unexpected).toEqual([]);
  });
});
