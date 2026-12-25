import type { Photo } from "../domain/records.ts";

// Store each original without compression or byte conversion.
const table = Uint32Array.from({ length: 256 }, (_, c) => {
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function header(length: number) {
  const view = new DataView(new ArrayBuffer(length));
  let pos = 0;
  return {
    bytes: view.buffer,
    short(n: number) {
      view.setUint16(pos, n, true);
      pos += 2;
    },
    long(n: number) {
      view.setUint32(pos, n, true);
      pos += 4;
    },
  };
}
export async function archive<T extends Pick<Photo, "name" | "created">>(
  items: readonly T[],
  getFile: (item: T) => Promise<Blob>,
) {
  if (items.length >= 0xffff)
    throw new RangeError("Classic ZIP entry count exceeded");
  const data: BlobPart[] = [],
    directory: BlobPart[] = [];
  let offset = 0,
    size = 0;
  for (const [i, p] of items.entries()) {
    const file = await getFile(p);
    const name = new TextEncoder().encode(
      i + 1 + "-" + p.name.replace(/[/\\:*?"<>|]/g, "_"),
    );
    const nextOffset = offset + 30 + name.length + file.size;
    const nextSize = size + 46 + name.length;
    if (name.length > 0xffff || nextOffset + nextSize + 22 >= 0xffffffff) {
      throw new RangeError("Classic ZIP size exceeded");
    }
    const date = new Date(p.created);
    let crc = -1;
    for (const byte of new Uint8Array(await file.arrayBuffer()))
      crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
    const local = header(30),
      central = header(46);
    local.long(0x04034b50);
    central.long(0x02014b50);
    central.short(20);
    for (const h of [local, central]) {
      h.short(20);
      h.short(2048);
      h.short(0);
      h.short(
        (date.getHours() << 11) |
          (date.getMinutes() << 5) |
          (date.getSeconds() >> 1),
      );
      h.short(
        ((date.getFullYear() - 1980) << 9) |
          ((date.getMonth() + 1) << 5) |
          date.getDate(),
      );
      h.long(~crc);
      h.long(file.size);
      h.long(file.size);
      h.short(name.length);
      h.short(0);
    }
    central.short(0);
    central.short(0);
    central.short(0);
    central.long(0);
    central.long(offset);
    data.push(local.bytes, name, file);
    directory.push(central.bytes, name);
    offset = nextOffset;
    size = nextSize;
  }
  const end = header(22);
  end.long(0x06054b50);
  end.long(0);
  end.short(items.length);
  end.short(items.length);
  end.long(size);
  end.long(offset);
  end.short(0);
  return new Blob([...data, ...directory, end.bytes], {
    type: "application/zip",
  });
}
