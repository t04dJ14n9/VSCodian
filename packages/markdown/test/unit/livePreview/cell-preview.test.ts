import assert from "node:assert/strict";
import test from "node:test";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { markdownCellLanguage } from "../../../src/markdown/dialect/language";
import { documentTree } from "../../../src/plugins/livePreview/api";
import { inlineDecorations } from "../../../src/plugins/livePreview/inline";
import { inlineRenderers } from "../../../src/plugins/livePreview/registry";
import {
  nestedEditorsFollowNote,
  nestedInlinePreview,
} from "../../../src/plugins/livePreview/nested-inline";
import { setUnresolved, unresolvedLinks } from "../../../src/plugins/links/api";
import type { RenderService } from "../../../src/plugins/render/api";
import { embedOfImage } from "../../../src/plugins/embeds/image-anchor";
import { withSheetWindow } from "../../support/sheet-window";
import { wikiLinkRenderer } from "../../../src/plugins/links/webview";

/** The cell's text as drawn with the caret at `caret`: hidden marks left out. */
function shown(
  text: string,
  caret: number,
  extensions: Extension = [],
): string {
  const state = EditorState.create({
    doc: text,
    selection: { anchor: caret },
    extensions: [markdownCellLanguage(), documentTree, extensions],
  });
  let result = "";
  let at = 0;
  inlineDecorations(state, [{ from: 0, to: text.length }]).between(
    0,
    text.length,
    (from, to, { spec }) => {
      if (from < to && spec.class === undefined && from >= at) {
        result += text.slice(at, from);
        at = to;
      }
    },
  );
  return result + text.slice(at);
}

test("only the element at an open cell's caret shows its Markdown", () => {
  const text = "a **bold** and *italic* or `code`";
  assert.equal(shown(text, 0), "a bold and italic or code");
  assert.equal(shown(text, 5), "a **bold** and italic or code");
  assert.equal(shown(text, 18), "a bold and *italic* or code");
  assert.equal(shown(text, text.length), "a bold and italic or `code`");
});

test("a link in an open cell shows its text until the caret touches it", () => {
  const text = "see [[Note\\|Zed]] now";
  const links = inlineRenderers.of(wikiLinkRenderer);
  assert.match(shown(text, 0, links), /^see .*Zed now$/);
  assert.doesNotMatch(shown(text, 0, links), /\[\[/);
  assert.equal(shown(text, 8, links), text);
});

test("the escape before a cell link's alias is not part of its target", () => {
  const state = EditorState.create({
    doc: "[[Note\\|Zed]] x",
    selection: { anchor: 13 },
    extensions: [
      markdownCellLanguage(),
      documentTree,
      inlineRenderers.of(wikiLinkRenderer),
    ],
  });
  const targets: unknown[] = [];
  inlineDecorations(state, [{ from: 0, to: 15 }]).between(
    0,
    15,
    (_from, _to, { spec }) => {
      targets.push(spec.attributes?.["data-href"]);
    },
  );
  assert.deepEqual(targets.filter(Boolean), ["Note"]);
});

test("block marks in an open cell are text", () => {
  for (const text of [
    "- item",
    "1. item",
    "# title",
    "> quote",
    "---",
    "    code",
    "- [ ] task",
    "[^1]: note",
    "```js",
  ]) {
    const state = EditorState.create({
      doc: text,
      extensions: [markdownCellLanguage(), documentTree],
    });
    const blocks: string[] = [];
    for (
      let node = state.field(documentTree).topNode.firstChild;
      node;
      node = node.nextSibling
    ) {
      blocks.push(node.name);
    }
    assert.deepEqual(blocks, ["Paragraph"], text);
  }
});

test("an open cell's preview follows the note's renderers and link status", () => {
  withSheetWindow(() => {
    const renderers = new Compartment();
    const note = new EditorView({
      extensions: [
        unresolvedLinks,
        renderers.of(inlineRenderers.of(wikiLinkRenderer)),
        nestedEditorsFollowNote,
      ],
    });
    const cell = new EditorView({
      doc: "[[Missing]]",
      extensions: [
        markdownCellLanguage(),
        nestedInlinePreview(note, {} as RenderService),
      ],
    });
    note.dispatch({ effects: setUnresolved.of(new Set(["missing"])) });
    assert.ok(cell.state.field(unresolvedLinks).has("missing"));
    // Its plugin stopped: the open cell must not draw with it any more.
    note.dispatch({ effects: renderers.reconfigure([]) });
    assert.equal(cell.state.facet(inlineRenderers).length, 0);
    cell.destroy();
    note.dispatch({ effects: setUnresolved.of(new Set()) });
    note.destroy();
  });
});

test("an image in an open cell is never taken for one of the note's", () => {
  withSheetWindow(() => {
    // The table starts with an image, which is where the note's editor places
    // everything inside the table: Delete would have removed that one.
    const note = new EditorView({
      doc: "![a](a.png)",
      extensions: [markdownCellLanguage(), documentTree],
      parent: document.body,
    });
    const line = note.contentDOM.querySelector(".cm-line")!;
    const drawImage = (into: Element) => {
      const embed = document.createElement("span");
      into.prepend(embed);
      return embed.appendChild(document.createElement("img"));
    };
    assert.deepEqual(embedOfImage(note, drawImage(line)), { from: 0, to: 11 });

    const cell = new EditorView({ doc: "![b](b.png)" });
    line.prepend(cell.dom);
    const nested = drawImage(cell.contentDOM.querySelector(".cm-line")!);
    assert.equal(embedOfImage(note, nested), undefined);
    cell.destroy();
    note.destroy();
  });
});
