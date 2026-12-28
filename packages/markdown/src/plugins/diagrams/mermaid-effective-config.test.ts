import type { Mermaid, MermaidConfig } from "mermaid";

/**
 * Mermaid 13 has no `mermaidAPI.getConfig()`. `prepare` resolves the config a
 * render of `source` uses, the initialized config with the per-call config and
 * the diagram's own front matter and directives applied.
 */
export type EffectiveMermaidConfig = MermaidConfig & {
  html?: { labels?: boolean };
};

export async function effectiveMermaidConfig(
  mermaid: Mermaid,
  source: string,
  options?: Parameters<Mermaid["prepare"]>[1],
): Promise<EffectiveMermaidConfig> {
  const prepared = await mermaid.prepare(source, options);
  return prepared.config as EffectiveMermaidConfig;
}
