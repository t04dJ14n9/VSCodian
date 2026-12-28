import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { DiagramRenderer } from "./renderer";

test("over-budget Sankey goes through capped render before either preparatory parser or node defaults", async () => {
  const dom = new JSDOM("");
  const previousDocument = Object.getOwnPropertyDescriptor(
    globalThis,
    "document",
  );
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: dom.window.document,
  });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: dom.window,
  });
  const { default: mermaid } = await import("mermaid");
  const initialize = mermaid.initialize;
  const parse = mermaid.parse;
  const render = mermaid.render;
  let preparatoryParses = 0;
  let graphParses = 0;
  let defaultsAtRender = -1;
  let received = "";
  const limitedSvg =
    "<svg><text>Maximum text size in diagram exceeded</text></svg>";
  // Scale the actual protected Mermaid budget down; never parse a large payload.
  mermaid.initialize = (config) => initialize({ ...config, maxTextSize: 64 });
  mermaid.parse = ((...args) => {
    preparatoryParses++;
    return parse(...args);
  }) as typeof parse;
  const prepare = mermaid.prepare;
  mermaid.prepare = ((...args: Parameters<typeof prepare>) => {
    graphParses++;
    return prepare(...args);
  }) as typeof prepare;
  mermaid.render = (async (_id, source, options) => {
    received = source;
    const perCall =
      options && !(options instanceof dom.window.Element)
        ? (options as { config?: { sankey?: { nodeColors?: object } } }).config
        : undefined;
    defaultsAtRender = Object.keys(perCall?.sankey?.nodeColors ?? {}).length;
    // The existing public render contract substitutes a small non-Sankey diagram.
    return { svg: limitedSvg, diagramType: "flowchart-v2" };
  }) as typeof render;
  const renderer = new DiagramRenderer(
    { debug() {}, warn() {}, error() {} },
    undefined,
    undefined,
    (svg) => svg,
  );
  try {
    const source =
      "sankey-beta\n" +
      Array.from(
        { length: 12 },
        (_, index) => `Source${index},Target${index},1\n`,
      ).join("");
    assert.ok(source.length > 64 && source.length < 512);
    const draw = (
      renderer as unknown as {
        renderMermaidSvg: (source: string) => Promise<string>;
      }
    ).renderMermaidSvg.bind(renderer);
    assert.equal(await draw(source), limitedSvg);
    assert.equal(received, source);
    assert.equal((await prepare("flowchart LR\nA-->B")).config.maxTextSize, 64);
    assert.equal(
      preparatoryParses,
      0,
      "no public parse before the ordinary render budget",
    );
    assert.equal(
      graphParses,
      0,
      "no graph extraction before the ordinary render budget",
    );
    assert.equal(
      defaultsAtRender,
      0,
      "no per-node defaults allocated before the ordinary render budget",
    );
  } finally {
    renderer.dispose();
    mermaid.initialize = initialize;
    mermaid.parse = parse;
    mermaid.prepare = prepare;
    mermaid.render = render;
    if (previousDocument) {
      Object.defineProperty(globalThis, "document", previousDocument);
    } else {
      Reflect.deleteProperty(globalThis, "document");
    }
    if (previousWindow) {
      Object.defineProperty(globalThis, "window", previousWindow);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }
    dom.window.close();
  }
});

test("raw-large Sankey is refused by Mermaid 13's raw-length limit, before node defaults", async () => {
  const dom = new JSDOM("");
  const previousDocument = Object.getOwnPropertyDescriptor(
    globalThis,
    "document",
  );
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: dom.window.document,
  });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: dom.window,
  });
  const { default: mermaid } = await import("mermaid");
  const initialize = mermaid.initialize;
  const prepare = mermaid.prepare;
  let preparations = 0;
  mermaid.initialize = (config) => initialize({ ...config, maxTextSize: 64 });
  mermaid.prepare = ((...args: Parameters<typeof prepare>) => {
    preparations++;
    return prepare(...args);
  }) as typeof prepare;
  const renderer = new DiagramRenderer(
    { debug() {}, warn() {}, error() {} },
    undefined,
    undefined,
    (svg) => svg,
  );
  try {
    const source =
      "---\nconfig:\n  sankey:\n    nodeColors:\n      Target: '#ff0000'\n---\n%% " +
      "comment ".repeat(20) +
      "\nsankey-beta\nSource,Target,1\n";
    const draw = (
      renderer as unknown as {
        renderMermaidSvg: (source: string) => Promise<string>;
      }
    ).renderMermaidSvg.bind(renderer);
    assert.ok(source.length > 64 && source.length < 512);
    // Mermaid 13 checks maxTextSize on the raw text, before it cleans
    // comments and front matter, so a raw-large source is over the limit
    // even when its cleaned text would fit (Mermaid 12 cleaned first).
    await assert.rejects(draw(source), (error: { code?: string }) => {
      assert.equal(error.code, "LIMIT");
      return true;
    });
    assert.equal(
      preparations,
      0,
      "no node defaults prepared for a source over the limit",
    );
  } finally {
    renderer.dispose();
    mermaid.initialize = initialize;
    mermaid.prepare = prepare;
    if (previousDocument) {
      Object.defineProperty(globalThis, "document", previousDocument);
    } else {
      Reflect.deleteProperty(globalThis, "document");
    }
    if (previousWindow) {
      Object.defineProperty(globalThis, "window", previousWindow);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }
    dom.window.close();
  }
});
