import { propertySearch } from "../../markdown/properties/value-search";
import type {
  ValueChoice,
  ValueChoices,
  ValueLookup,
} from "./value-suggestions";

/** Where the values a property field offers come from. */
export interface ValueSources {
  /** What other notes have under this property. */
  values(key: string): Promise<readonly string[]>;
  /** The link list the editor itself shows for `[[` typed like this. */
  links(text: string, caret: number): Promise<readonly ValueChoice[]>;
}

/** Text, List and Tags fields' suggestions, `present` being a list's items. */
export function propertyValueLookup(
  sources: ValueSources,
  key: string,
  present: readonly string[],
): ValueLookup {
  const isTags = key.toLowerCase() === "tags";
  const identity = (value: string) =>
    isTags ? tagText(value).toLowerCase() : value;
  const used = new Set(present.map(identity));
  let search: Promise<ReturnType<typeof propertySearch>> | undefined;
  return async (text, caret): Promise<ValueChoices> => {
    if (!isTags && text.startsWith("[[")) {
      return {
        choices: await sources.links(text, caret),
        selected: namesTarget(text) ? 0 : -1,
      };
    }
    search ??= sources
      .values(key)
      .then((values) =>
        propertySearch(values.filter((value) => !used.has(identity(value)))),
      );
    const query = isTags ? tagText(text) : text;
    const { matches, typoOnly } = (await search)(query);
    const choices = matches.map((value) => ({
      label: value,
      text: value,
      ...(isTags && { completion: { text: value, caret: value.length } }),
    }));
    // A near miss is a suggestion, never an automatic spelling correction.
    const select = !typoOnly && (isTags ? !!query : namesTarget(query));
    return { choices, selected: select ? 0 : -1 };
  };
}

function tagText(text: string): string {
  return text.trim().replace(/^#/, "");
}

/**
 * Whether a Text or List field's text is far enough along for Enter to take the
 * first row. Before that, Enter keeps exactly what was typed.
 */
function namesTarget(text: string): boolean {
  // A bare link opening names nothing yet, and `[[^` only asks to search blocks.
  const isUnnamedLink = text === "[[" || text.startsWith("[[^");
  return text !== "" && !text.startsWith("#") && !isUnnamedLink;
}
