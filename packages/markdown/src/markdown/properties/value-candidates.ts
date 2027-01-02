import { frontmatterTags } from "../tags/grammar";

const inNaturalOrder = new Intl.Collator(undefined, { numeric: true }).compare;
type Header = Record<string, unknown>;

/** Give a note one vote per value, even if it contains duplicate list items. */
export function vaultPropertyValues(
  headers: readonly (Header | undefined)[],
  key: string,
): string[] {
  const tags = key.toLowerCase() === "tags";
  const counts = new Map<string, number>();
  const spellings = new Map<string, Map<string, number>>();
  for (const header of headers) {
    if (!header) {
      continue;
    }
    const values = tags ? frontmatterTags(header) : texts(header, key);
    const seen = new Set<string>();
    for (const value of values) {
      const id = tags ? value.toLowerCase() : value;
      if (seen.has(id)) {
        continue;
      }
      seen.add(id);
      counts.set(id, (counts.get(id) ?? 0) + 1);
      if (tags) {
        const variants = spellings.get(id) ?? new Map<string, number>();
        variants.set(value, (variants.get(value) ?? 0) + 1);
        spellings.set(id, variants);
      }
    }
  }
  return byFrequency(counts)
    .slice(0, 50_000)
    .map((id) => {
      const variants = spellings.get(id);
      return variants ? byFrequency(variants)[0]! : id;
    });
}

function byFrequency(counts: Map<string, number>): string[] {
  return [...counts.keys()].sort(
    (a, b) => counts.get(b)! - counts.get(a)! || inNaturalOrder(a, b),
  );
}

function texts(header: Header, key: string): string[] {
  if (!Object.hasOwn(header, key)) {
    return [];
  }
  const value = header[key];
  const items: unknown[] = Array.isArray(value) ? value : [value];
  return items.filter(
    (item): item is string =>
      typeof item === "string" && !!item.trim() && item.length <= 8192,
  );
}
