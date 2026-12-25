import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Original, Photo } from "../../src/lib/db.ts";
import {
  albumFiles,
  albumZip,
  photoFileName,
  zipFileName,
} from "../../src/lib/export.ts";

const takenAt = new Date(2026, 11, 25, 14, 32).getTime();
const jpeg = { type: "image/jpeg", name: "image.jpg" };

describe("file names", () => {
  test("carry the capture order and date", () => {
    expect(photoFileName(takenAt, jpeg)).toBe("2026-12-25_14h32.jpg");
    expect(photoFileName(takenAt, jpeg, { index: 0, count: 20 })).toBe(
      "01_2026-12-25_14h32.jpg",
    );
    expect(photoFileName(takenAt, jpeg, { index: 6, count: 120 })).toBe(
      "007_2026-12-25_14h32.jpg",
    );
  });

  test("keep the extension of an unknown type", () => {
    const raw = { type: "", name: "IMG_1.DNG" };
    expect(photoFileName(takenAt, raw)).toBe("2026-12-25_14h32.dng");
  });

  test.each([
    ["Rue Oberkampf", "Rue Oberkampf.zip"],
    ["Clio 12/2026 : départ", "Clio 12 2026 départ.zip"],
    ["../..", "Album.zip"],
  ])("archive %j -> %j", (name, expected) => {
    expect(zipFileName(name)).toBe(expected);
  });
});

describe("album export", () => {
  const photos = Array.from({ length: 20 }, (_, index) => ({
    id: `p${index}`,
    takenAt: takenAt + index * 60_000,
    note: index === 2 ? "Rayure porte d'entrée" : "",
  })) as Photo[];
  const originals = new Map(
    photos.map(({ id }, index) => {
      const bytes = new Uint8Array(5000 + index);
      crypto.getRandomValues(bytes);
      return [id, { photoId: id, bytes: bytes.buffer, ...jpeg } as Original];
    }),
  );
  const read = async (id: string) => originals.get(id)!;
  const failing = async (id: string) => {
    if (id === "p7") throw new Error("unreadable");
    return read(id);
  };

  let folder: string;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "lumos-"));
  });
  afterEach(() => rmSync(folder, { recursive: true }));

  test("a ZIP read by a standard tool holds the exact originals", async () => {
    const zip = await albumZip("Rue Oberkampf", photos, read);
    expect(zip.name).toBe("Rue Oberkampf.zip");
    const path = join(folder, "a.zip");
    writeFileSync(path, Buffer.from(await zip.arrayBuffer()));
    const list = execFileSync("unzip", ["-Z1", path], { encoding: "utf8" });
    const names = list.trim().split("\n");
    expect(names).toHaveLength(21);
    expect(names[0]).toBe("01_2026-12-25_14h32.jpg");
    expect(names[19]).toBe("20_2026-12-25_14h51.jpg");
    execFileSync("unzip", ["-q", path, "-d", folder]);
    photos.forEach(({ id }, index) => {
      const extracted = readFileSync(join(folder, names[index]!));
      expect(extracted.equals(Buffer.from(originals.get(id)!.bytes))).toBe(
        true,
      );
    });
    expect(readFileSync(join(folder, "notes.txt"), "utf8")).toBe(
      "03_2026-12-25_14h34.jpg : Rayure porte d'entrée\n",
    );
  });

  test("separate files hold the exact originals", async () => {
    const files = await albumFiles(photos, read);
    expect(files).toHaveLength(20);
    expect(files[4]!.name).toBe("05_2026-12-25_14h36.jpg");
    expect(new Uint8Array(await files[4]!.arrayBuffer())).toEqual(
      new Uint8Array(originals.get("p4")!.bytes),
    );
  });

  test("an unreadable original rejects the whole export", async () => {
    await expect(albumZip("A", photos, failing)).rejects.toThrow("unreadable");
    await expect(albumFiles(photos, failing)).rejects.toThrow("unreadable");
  });
});
