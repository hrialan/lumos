import { execFileSync } from "node:child_process";
import { extname } from "node:path";

export const baselineRevision = "aceb0dcb516810f5e3da157fb9cf8d8a9642273a";

const types: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "application/javascript",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

export function baselineFiles() {
  const sources = execFileSync(
    "git",
    ["ls-tree", "-r", "--name-only", baselineRevision, "public"],
    {
      encoding: "utf8",
    },
  )
    .trim()
    .split("\n");
  return new Map(
    sources.map((source) => [
      source.slice("public/".length),
      {
        body: execFileSync("git", ["show", `${baselineRevision}:${source}`]),
        contentType: types[extname(source)] ?? "application/octet-stream",
      },
    ]),
  );
}
