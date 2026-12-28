import type { Mermaid } from "mermaid";
import { mountHtmlLabels } from "@mermaid-js/plugin-html-labels";

/**
 * Mermaid 13 draws every label as SVG text and leaves `$$...$$` as written.
 * HTML labels and math are extensions now: `@mermaid-js/plugin-html-labels`
 * (which still reads v12's `htmlLabels` key, as `html.labels`) and
 * `@mermaid-js/plugin-math` (MathJax, drawn as SVG paths).
 */
let registered: Promise<void> | undefined;
let mathAllowed = false;

/**
 * Registers both extensions once per page. The math extension typesets
 * `$$...$$` whatever `htmlLabels` says, but VSCodian draws label math only
 * once the vault is allowed, as Mermaid 12 did on its HTML-label path. So the
 * math provider is wrapped to decline while {@link setMermaidMathAllowed}
 * says the vault is not allowed, and the TeX stays as written.
 */
export function registerMermaidExtensions(mermaid: Mermaid): Promise<void> {
  registered ??= (async () => {
    const [{ htmlLabels }, { math }] = await Promise.all([
      import("@mermaid-js/plugin-html-labels"),
      import("@mermaid-js/plugin-math"),
    ]);
    const gatedMath: typeof math = {
      ...math,
      inline: (math.inline ?? []).map((provider) => ({
        ...provider,
        box: (tex: string, request: Parameters<typeof provider.box>[1]) =>
          mathAllowed ? provider.box(tex, request) : undefined,
      })),
    };
    await mermaid.registerPlugins([htmlLabels, gatedMath]);
  })();
  return registered;
}

/**
 * Whether the render that follows typesets label math. Renders run one at a
 * time (`mermaidTransaction`), so the flag belongs to the render in flight.
 */
export function setMermaidMathAllowed(allowed: boolean): void {
  mathAllowed = allowed;
}

/**
 * Puts the HTML of each label into a diagram inserted as an SVG string.
 * Mermaid 13 returns HTML labels as inert placeholders and swaps them in only
 * when the diagram is mounted (`bindFunctions`), which a cached string no
 * longer has. `mountHtmlLabels` does that swap for a stored string, and
 * sanitizes each label again as it does.
 */
export function mountMermaidHtmlLabels(element: Element): void {
  if (element.querySelector(".mermaid-html-label")) {
    mountHtmlLabels(element);
  }
}
