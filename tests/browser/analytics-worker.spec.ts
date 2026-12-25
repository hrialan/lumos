import { execFileSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { createServer } from "node:https";
import { chromium, expect, test } from "@playwright/test";
import { readCounterFixture } from "../../scripts/counter-fixture.ts";

test("the production-origin worker serves the shell and leaves measurement on its own origin", async ({
  baseURL,
  browserName,
  request,
}) => {
  test.skip(
    browserName !== "chromium",
    "This isolated HTTPS harness uses Chromium host mapping",
  );
  const fixture = await readCounterFixture();
  const credentials = execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=hrialan.github.io",
      "-keyout",
      "/dev/stdout",
      "-out",
      "/dev/stdout",
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );
  const key = credentials.match(
    /-----BEGIN (?:RSA )?PRIVATE KEY-----[\s\S]+?-----END (?:RSA )?PRIVATE KEY-----/,
  )?.[0];
  const cert = credentials.match(
    /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/,
  )?.[0];
  if (!key || !cert)
    throw new Error("Cannot generate temporary TLS credentials");

  const hits: string[] = [];
  const server = createServer({ key, cert }, async (incoming, response) => {
    const path = incoming.url ?? "/";
    try {
      if (incoming.headers.host === "gc.zgo.at" && path === "/count.v5.js") {
        response.writeHead(200, {
          "Content-Type": "application/javascript",
          "Access-Control-Allow-Origin": "*",
        });
        response.end(fixture);
        return;
      }
      if (
        incoming.headers.host === "hrialan-lumos.goatcounter.com" &&
        path.startsWith("/count?")
      ) {
        hits.push(path);
        response.writeHead(204).end();
        return;
      }
      if (
        incoming.headers.host === "hrialan.github.io" &&
        baseURL &&
        path.startsWith("/lumos/")
      ) {
        const target = new URL(path.slice("/lumos/".length), baseURL).href;
        if (target.startsWith(baseURL)) {
          const preview = await request.get(target, { maxRedirects: 0 });
          response.writeHead(preview.status(), {
            "Content-Type":
              preview.headers()["content-type"] ?? "application/octet-stream",
          });
          response.end(await preview.body());
          return;
        }
      }
      response.writeHead(404).end();
    } catch {
      response.writeHead(502).end();
    }
  });

  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("Missing test server address");
    const hosts = [
      "hrialan.github.io",
      "gc.zgo.at",
      "hrialan-lumos.goatcounter.com",
    ];
    const rules = hosts.map(
      (host) => "MAP " + host + " 127.0.0.1:" + address.port,
    );
    const publicKey = new X509Certificate(cert).publicKey.export({
      type: "spki",
      format: "der",
    });
    const trust = createHash("sha256").update(publicKey).digest("base64");
    const browser = await chromium.launch({
      args: [
        "--no-proxy-server",
        "--ignore-certificate-errors-spki-list=" + trust,
        "--host-resolver-rules=" + [...rules, "MAP * ~NOTFOUND"].join(","),
      ],
    });
    try {
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.goto("https://hrialan.github.io/lumos/");
      await page.waitForFunction(
        () => !!navigator.serviceWorker.controller,
        undefined,
        { timeout: 5000 },
      );
      await expect.poll(() => hits.length).toBe(1);
      await page.locator("#help").click();
      await expect.poll(() => hits.length).toBe(2);
      expect(
        hits.map((hit) =>
          new URL(hit, "https://local.test").searchParams.get("p"),
        ),
      ).toEqual(["/lumos/", "help_open"]);
      const cached = await page.evaluate(async () => {
        const names = await caches.keys();
        const shell = await caches.open(names[0]);
        return (await shell.keys()).map((entry) => entry.url);
      });
      expect(cached.length).toBeGreaterThan(5);
      expect(
        cached.every((url) =>
          url.startsWith("https://hrialan.github.io/lumos/"),
        ),
      ).toBe(true);
    } finally {
      await browser.close();
    }
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
