import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import {
  COUNTER_INTEGRITY,
  COUNTER_SCRIPT,
} from "../src/analytics/contract.ts";

const directory = new URL("../node_modules/.cache/lumos/", import.meta.url);
const fixture = new URL(COUNTER_INTEGRITY + ".js", directory);

function verify(script: Buffer) {
  const integrity =
    "sha384-" + createHash("sha384").update(script).digest("base64");
  if (integrity !== COUNTER_INTEGRITY)
    throw new Error("Counter fixture failed its integrity check");
  return script;
}

export async function readCounterFixture() {
  return verify(await readFile(fixture));
}

if (import.meta.main) {
  const localSource = process.argv[2];
  async function acquire() {
    if (localSource) return verify(await readFile(localSource));
    try {
      return await readCounterFixture();
    } catch {
      const response = await fetch(COUNTER_SCRIPT, { redirect: "error" });
      if (!response.ok)
        throw new Error("Counter fixture download failed: " + response.status);
      return verify(Buffer.from(await response.arrayBuffer()));
    }
  }

  const script = await acquire();
  await mkdir(directory, { recursive: true });
  await writeFile(fixture, script);
  console.log("Verified GoatCounter fixture");
}
