import type { PropertyContext } from "./context";

type Disclosure = Required<
  Pick<
    PropertyContext,
    "expandedLists" | "expandList" | "expandedValues" | "setValueExpanded"
  >
>;

/** What the reader opened in one panel's sheet, kept while the panel is open. */
export function createDisclosure(): Disclosure {
  const lists = new Set<string>();
  let values: ReadonlySet<string> = new Set();
  return {
    expandedLists: () => lists,
    expandList: (key) => {
      lists.add(key);
    },
    expandedValues: () => values,
    setValueExpanded: (key, expanded) => {
      const others = [...values].filter((other) => other !== key);
      values = new Set(expanded ? [...others, key] : others);
    },
  };
}
