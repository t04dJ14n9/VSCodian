import {
  validPropertyName,
  valuePropertyKind,
  type DisplayPropertyKind,
  type PropertyTypes,
} from "../../markdown/properties/types";

export function vaultPropertyNames(
  values: readonly (Record<string, unknown> | undefined)[],
  types: PropertyTypes,
): string[] {
  const names = new Set([
    "tags",
    "aliases",
    "cssclasses",
    ...Object.keys(types),
  ]);
  for (const properties of values) {
    for (const name of Object.keys(properties ?? {})) {
      if (validPropertyName(name)) {
        names.add(name);
      }
    }
  }
  return [...names]
    .sort((left, right) => left.localeCompare(right))
    .slice(0, 50_000);
}

/** The kind each name's first value has in the vault, by lower-case name. */
export function inferredPropertyTypes(
  values: readonly (Record<string, unknown> | undefined)[],
): PropertyTypes {
  const kinds = new Map<string, DisplayPropertyKind>();
  for (const properties of values) {
    for (const [name, value] of Object.entries(properties ?? {})) {
      const key = name.toLowerCase();
      if (value !== null && validPropertyName(name) && !kinds.has(key)) {
        kinds.set(key, valuePropertyKind(value));
      }
    }
  }
  // Text is what an unknown name shows anyway, and JSON is never a type.
  return Object.fromEntries(
    [...kinds].filter(([, kind]) => kind !== "text" && kind !== "json"),
  ) as PropertyTypes;
}
