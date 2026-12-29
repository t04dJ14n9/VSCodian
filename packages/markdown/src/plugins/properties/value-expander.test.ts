import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { EditorView } from "@codemirror/view";
import { withSheetWindow } from "../../../test/support/sheet-window";
import type { PropertyContext } from "./context";
import { propertiesHeightFromMarkup } from "./estimated-height";
import { renderProperties } from "./sheet-html";
import { syncValueExpanders } from "./value-expander";

const LINES = Array.from({ length: 12 }, (_, index) => `  - {id: s${index}}`);
const SOURCE = `---\nsources:\n${LINES.join("\n")}\ntitle: Short\n---\n`;

/** A sheet whose `sources` value is cut off, and CodeMirror's measure. */
function openSheet() {
  const container = document.createElement("div");
  container.innerHTML = renderProperties(SOURCE);
  const row = container.querySelector<HTMLElement>(
    '[data-property-row="sources"]',
  )!;
  const value = row.querySelector<HTMLElement>(".mod-unknown")!;
  const size = { scrollHeight: 800, clientHeight: 140 };
  for (const name of ["scrollHeight", "clientHeight"] as const) {
    Object.defineProperty(value, name, { get: () => size[name] });
  }
  Object.defineProperty(row, "clientHeight", { value: 140 });
  let expanded: ReadonlySet<string> = new Set();
  const context = {
    source: "note",
    expandedValues: () => expanded,
    setValueExpanded: (key: string, isExpanded: boolean) => {
      expanded = new Set(isExpanded ? [key] : []);
    },
  } as unknown as PropertyContext;
  const view = {
    scrollDOM: document.createElement("div"),
    requestMeasure(measure?: { read(): unknown; write(value: unknown): void }) {
      measure?.write(measure.read());
    },
  } as unknown as EditorView;
  return {
    container,
    row,
    size,
    expanded: () => [...expanded],
    sync: () => syncValueExpanders(container, context, view),
    button: () =>
      container.querySelector<HTMLButtonElement>("[data-property-expand]"),
  };
}

test("only a value that is cut off gets a button, under its name", () => {
  withSheetWindow(() => {
    const sheet = openSheet();
    sheet.sync();
    assert.equal(
      sheet.container.querySelectorAll("[data-property-expand]").length,
      1,
    );
    assert.ok(sheet.button()!.closest(".metadata-property-key"));
    assert.equal(sheet.button()!.getAttribute("aria-label"), "Expand sources");

    sheet.size.scrollHeight = 140;
    sheet.sync();
    assert.equal(sheet.button(), null, "gone once the value fits");
  });
});

test("the button shows the whole value and shrinks it again", () => {
  withSheetWindow(() => {
    const sheet = openSheet();
    sheet.sync();
    sheet.button()!.click();
    assert.ok(sheet.row.hasAttribute("data-property-expanded"));
    assert.deepEqual(sheet.expanded(), ["sources"]);
    assert.equal(
      sheet.button()!.getAttribute("aria-label"),
      "Collapse sources",
    );

    // Nothing is cut off at this height, and a redrawn row starts without the mark.
    sheet.size.clientHeight = 800;
    sheet.row.removeAttribute("data-property-expanded");
    sheet.button()!.remove();
    sheet.sync();
    assert.ok(sheet.row.hasAttribute("data-property-expanded"));
    assert.ok(sheet.button(), "an expanded value keeps its button");

    sheet.button()!.click();
    assert.ok(!sheet.row.hasAttribute("data-property-expanded"));
    assert.deepEqual(sheet.expanded(), []);
  });
});

test("an expanded value that became short loses its button and its mark", () => {
  withSheetWindow(() => {
    const sheet = openSheet();
    sheet.sync();
    sheet.button()!.click();
    sheet.size.scrollHeight = sheet.size.clientHeight = 30;
    sheet.sync();
    assert.equal(sheet.button(), null);
    assert.ok(!sheet.row.hasAttribute("data-property-expanded"));
    assert.deepEqual(sheet.expanded(), []);
  });
});

test("an expanded value reserves its whole height", () => {
  const markup = renderProperties(SOURCE);
  const capped = propertiesHeightFromMarkup(markup);
  const whole = propertiesHeightFromMarkup(markup, new Set(["sources"]));
  // Twelve objects of three lines each, in a pair of brackets.
  assert.equal(whole - capped, 38 * 22 + 8 - 140);
  assert.equal(propertiesHeightFromMarkup(markup, new Set(["title"])), capped);
});

test("expanding lifts every height limit of the row", () => {
  const css = readFileSync(
    fileURLToPath(new URL("./properties.css", import.meta.url)),
    "utf8",
  ).replace(/\s+/g, " ");
  assert.match(
    css,
    /\.property-row\[data-property-expanded\] \{ --property-value-max-height: none; \}/,
  );
});
