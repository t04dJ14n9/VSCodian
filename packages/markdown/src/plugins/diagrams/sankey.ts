import type { Mermaid } from "mermaid";

/** Use Mermaid's CSV grammar and normalized IDs, not an independent CSV parser. */
export async function defaultSankeyNodeColors(
  mermaid: Mermaid,
  source: string,
  colors: readonly string[],
): Promise<Record<string, string>> {
  // Apply the same sanitized frontmatter/directives used by the normal render.
  // Mermaid 13 has no `mermaidAPI.getDiagramFromText`; `prepare` returns the
  // parsed model, whose nodes carry the same normalized CSV ids.
  const { parse } = await mermaid.prepare(source);
  const model = parse.model as { nodes: Array<{ id: string }> };
  return Object.fromEntries(
    model.nodes.map(({ id }, index) => [id, colors[index % colors.length]!]),
  );
}
