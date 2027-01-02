/** Results within a rank keep the host's frequency and natural name order. */
const limit = 50;
const enum Rank {
  Exact,
  Folded,
  Joined,
  Prefix,
  Word,
  Initials,
  Contains,
  Typo,
}

function fold(text: string): string {
  return text.normalize("NFKC").trim().toLowerCase();
}

function join(text: string): string {
  return text.replace(/[\s_-]+/gu, "");
}

/** One insertion, deletion, substitution or adjacent transposition. */
function oneEdit(a: string, b: string): boolean {
  if (a.length < 4 || a.length > 64 || Math.abs(a.length - b.length) > 2) {
    return false;
  }
  const left = Array.from(a);
  const right = Array.from(b);
  if (left.length < 4 || Math.abs(left.length - right.length) > 1) {
    return false;
  }
  let at = 0;
  while (at < left.length && left[at] === right[at]) {
    at++;
  }
  const skip = (chars: string[], n: number) => chars.slice(at + n).join("");
  if (left.length !== right.length) {
    return (
      skip(left, Number(left.length > right.length)) ===
      skip(right, Number(right.length > left.length))
    );
  }
  return (
    skip(left, 1) === skip(right, 1) ||
    (left[at] === right[at + 1] &&
      left[at + 1] === right[at] &&
      skip(left, 2) === skip(right, 2))
  );
}

function prepare(value: string) {
  const folded = fold(value);
  const words = folded.split(/[\s/_-]+/u);
  return {
    value,
    folded,
    joined: join(folded),
    words,
    initials: words.map((word) => word[0]).join(""),
  };
}

type Entry = ReturnType<typeof prepare>;

function rank(entry: Entry, query: Entry): Rank | undefined {
  if (entry.value === query.value) {
    return Rank.Exact;
  }
  if (entry.folded === query.folded) {
    return Rank.Folded;
  }
  const key = query.joined;
  if (!key) {
    return entry.folded.includes(query.folded) ? Rank.Contains : undefined;
  }
  if (entry.joined === key) {
    return Rank.Joined;
  }
  if (entry.joined.startsWith(key)) {
    return Rank.Prefix;
  }
  if (entry.words.some((word) => word.startsWith(key))) {
    return Rank.Word;
  }
  if (key.length > 1 && entry.initials === key) {
    return Rank.Initials;
  }
  if (entry.joined.includes(key)) {
    return Rank.Contains;
  }
  return oneEdit(key, entry.joined) ? Rank.Typo : undefined;
}

/** Prepare once per focus, and search the entire pool before limiting the menu. */
export function propertySearch(values: readonly string[]) {
  let entries: Entry[] | undefined;
  return (text: string) => {
    if (!text.trim()) {
      return { matches: values.slice(0, limit), typoOnly: false };
    }
    const query = prepare(text);
    entries ??= values.map(prepare);
    const rows = Array.from({ length: Rank.Typo + 1 }, (): string[] => []);
    for (const entry of entries) {
      const score = rank(entry, query);
      if (score !== undefined && rows[score]!.length < limit) {
        rows[score]!.push(entry.value);
      }
    }
    const matches = rows.flat().slice(0, limit);
    return {
      matches,
      typoOnly: matches.length > 0 && matches[0] === rows[Rank.Typo]![0],
    };
  };
}
