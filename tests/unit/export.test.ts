import { expect, it, vi } from "vitest";
import { exportOriginals } from "../../src/features/export";
import { archive } from "../../src/features/zip";

const entry = { id: "first", name: "original.png", created: 0, expires: 105 };

it("rejects classic ZIP limits before reading an oversized entry", async () => {
  const blob = new Blob();
  Object.defineProperty(blob, "size", { value: 0xffffffff - 64 });
  const read = vi.spyOn(blob, "arrayBuffer");
  await expect(archive([entry], async () => blob)).rejects.toThrow(
    "Classic ZIP size",
  );
  expect(read).not.toHaveBeenCalled();

  const manyEntries = Array.from({ length: 0xffff }, () => entry);
  const getFile = vi.fn(async () => blob);
  await expect(archive(manyEntries, getFile)).rejects.toThrow("entry count");
  expect(getFile).not.toHaveBeenCalled();
});

it("rejects a name exceeding the classic ZIP byte limit", async () => {
  const blob = new Blob();
  const read = vi.spyOn(blob, "arrayBuffer");
  const longName = { ...entry, name: "é".repeat(32_768) + ".png" };
  await expect(archive([longName], async () => blob)).rejects.toThrow(
    "Classic ZIP size",
  );
  expect(read).not.toHaveBeenCalled();
});

it("fails an archive if an earlier photo expires during a later read", async () => {
  let time = 100;
  const second = { ...entry, id: "second", expires: 120 };
  const load = vi.fn(async (photo: typeof entry) => {
    if (photo.id === second.id) time = entry.expires;
    return new Blob([photo.id]);
  });
  await expect(
    exportOriginals([entry, second], load, () => time),
  ).rejects.toThrow("Photo expired");
  expect(load).toHaveBeenCalledTimes(2);
});
