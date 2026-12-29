import assert from "node:assert/strict";
import test from "node:test";
import { EditorState, type Extension } from "@codemirror/state";
import { markdownCellLanguage } from "../../../src/markdown/dialect/language";
import { documentTree } from "../../../src/plugins/livePreview/api";
import { inlineDecorations } from "../../../src/plugins/livePreview/inline";
import { inlineRenderers } from "../../../src/plugins/livePreview/registry";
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
