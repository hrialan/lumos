function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replaceAll("œ", "oe")
    .replaceAll("æ", "ae")
    .replaceAll("’", "'"); // iOS types curly apostrophes
}

/** True when every word of `query` appears in at least one of `fields`. */
export function matches(query: string, fields: readonly string[]): boolean {
  const text = fields.map(normalize).join("\n");
  return normalize(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}
