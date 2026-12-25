import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const [mode, directory, evidence, commit, version] = process.argv.slice(2);
if (!directory || !evidence || !["record", "verify"].includes(mode)) {
  throw new Error(
    "Usage: node scripts/release-evidence.ts record|verify DIRECTORY EVIDENCE [COMMIT VERSION]",
  );
}
const files = (
  await readdir(directory, { recursive: true, withFileTypes: true })
).filter((entry) => !entry.isDirectory());
const inventory: Record<string, string> = {};
for (const entry of files) {
  if (!entry.isFile())
    throw new Error("Release contains a non-file resource: " + entry.name);
  const path = join(entry.parentPath, entry.name);
  const name = relative(directory, path).split(sep).join("/");
  inventory[name] = createHash("sha256")
    .update(await readFile(path))
    .digest("hex");
}
const identity = JSON.parse(
  await readFile(join(directory, "release.json"), "utf8"),
) as {
  commit: string;
  version: string;
};
if (
  (commit && identity.commit !== commit) ||
  (version && identity.version !== version)
) {
  throw new Error(
    "Release identity does not match the workflow revision and version",
  );
}
const record =
  JSON.stringify(
    {
      ...identity,
      files: Object.fromEntries(
        Object.entries(inventory).sort(([a], [b]) => a.localeCompare(b, "en")),
      ),
    },
    null,
    2,
  ) + "\n";
if (mode === "record") await writeFile(evidence, record);
else if (record !== (await readFile(evidence, "utf8")))
  throw new Error("Release file inventory or SHA-256 digest differs");
