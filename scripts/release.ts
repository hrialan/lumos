import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { transformWithOxc } from "vite";
import type { Plugin } from "vite";

const workerSource = new URL("../src/pwa/worker.ts", import.meta.url);

function sha256(contents: string | Buffer) {
  return createHash("sha256").update(contents).digest("hex");
}

export function release(): Plugin {
  const version = process.env.LUMOS_VERSION ?? "dev";
  if (!/^[\w.-]{1,64}$/.test(version)) throw new Error("Invalid LUMOS_VERSION");

  return {
    name: "lumos-release",
    transformIndexHtml() {
      return [
        {
          tag: "meta",
          attrs: { name: "lumos-version", content: version },
          injectTo: "head",
        },
      ];
    },
    async writeBundle({ dir }) {
      if (!dir) throw new Error("Lumos needs a build output directory");
      const commit =
        process.env.LUMOS_COMMIT ??
        execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
      if (!/^[a-f0-9]{40}$/.test(commit))
        throw new Error("Invalid LUMOS_COMMIT");
      await writeFile(
        join(dir, "release.json"),
        JSON.stringify({ version, commit }) + "\n",
      );

      const files = (
        await readdir(dir, { recursive: true, withFileTypes: true })
      )
        .filter(
          (entry) =>
            entry.isFile() &&
            entry.name !== "sw.js" &&
            !entry.name.endsWith(".map"),
        )
        .map((entry) =>
          relative(dir, join(entry.parentPath, entry.name))
            .split(sep)
            .join("/"),
        )
        .sort();
      const assets: Record<string, string> = {};
      for (const file of files) {
        assets[file] = sha256(await readFile(join(dir, file)));
      }
      if (!assets["index.html"])
        throw new Error("Missing application entry point");
      assets["./"] = assets["index.html"];

      const worker = await transformWithOxc(
        await readFile(workerSource, "utf8"),
        "worker.ts",
      );
      const inventory = JSON.stringify(assets);
      const identity = sha256(inventory + worker.code);
      await writeFile(
        join(dir, "sw.js"),
        `const shellAssets = ${inventory};\nconst shellRelease = ${JSON.stringify(identity)};\n${worker.code}`,
      );
    },
  };
}
