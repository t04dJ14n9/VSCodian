import type { EditorView } from "@codemirror/view";
import { t } from "@workshop/l10n";
import { propertyFlairIcon } from "../../webview/ui/icons";
import type { PropertyContext } from "./context";

/** The parts of a value that properties.css limits in height. */
const LIMITED_VALUE =
  ".metadata-input-longtext:not(.metadata-input-yaml), .property-code, .mod-unknown, .property-list";

/**
 * Give every value that its height limit cuts off a button, in the free space
 * under its name, that shows it whole. The space is always there: a value cut
 * off is at least three lines tall.
 */
export function syncValueExpanders(
  container: HTMLElement,
  context: PropertyContext,
  view: EditorView,
): void {
  const rows = [
    ...container.querySelectorAll<HTMLElement>("[data-property-row]"),
  ];
  const expanded = context.expandedValues?.();
  for (const row of rows) {
    row.toggleAttribute(
      "data-property-expanded",
      expanded?.has(row.dataset.propertyRow!) ?? false,
    );
  }
  view.requestMeasure({
    key: container,
    read: () => rows.filter(needsExpander),
    write: (needing) => {
      for (const row of rows) {
        placeExpander(row, needing.includes(row), context, view);
      }
    },
  });
}

function expanderOf(row: HTMLElement): HTMLButtonElement | null {
  return row.querySelector<HTMLButtonElement>("[data-property-expand]");
}

function needsExpander(row: HTMLElement): boolean {
  if (isExpanded(row)) {
    return true;
  }
  const isCutOff = [...row.querySelectorAll<HTMLElement>(LIMITED_VALUE)].some(
    // A pixel of slack: line heights and gaps are fractions.
    (value) => value.scrollHeight > value.clientHeight + 1,
  );
  // Text being edited shows more lines than at rest, and a collapsed sheet
  // has no heights: neither says that the button has become needless.
  const isAtRest =
    row.clientHeight > 0 && !row.contains(row.ownerDocument.activeElement);
  return isCutOff || (!isAtRest && expanderOf(row) !== null);
}

function isExpanded(row: HTMLElement): boolean {
  return row.hasAttribute("data-property-expanded");
}

function placeExpander(
  row: HTMLElement,
  isNeeded: boolean,
  context: PropertyContext,
  view: EditorView,
): void {
  const existing = expanderOf(row);
  if (!isNeeded) {
    existing?.remove();
    return;
  }
  const button = existing ?? createExpander(row, context, view);
  labelExpander(button, row);
}

function createExpander(
  row: HTMLElement,
  context: PropertyContext,
  view: EditorView,
): HTMLButtonElement {
  const button = row.ownerDocument.createElement("button");
  button.type = "button";
  button.tabIndex = -1;
  button.className = "property-expand";
  button.dataset.propertyExpand = "";
  // The field being edited keeps its focus, and so its draft and caret.
  button.addEventListener("mousedown", (event) => event.preventDefault());
  button.addEventListener("click", () => {
    const willExpand = !isExpanded(row);
    context.setValueExpanded?.(row.dataset.propertyRow!, willExpand);
    row.toggleAttribute("data-property-expanded", willExpand);
    labelExpander(button, row);
    if (!willExpand) {
      scrollToRowTop(row, view.scrollDOM);
    }
    view.requestMeasure();
  });
  row.querySelector(".metadata-property-key")!.append(button);
  return button;
}

function labelExpander(button: HTMLButtonElement, row: HTMLElement): void {
  const key = row.dataset.propertyRow!;
  const [text, label] = isExpanded(row)
    ? [t("Collapse"), t("Collapse {0}", key)]
    : [t("Expand"), t("Expand {0}", key)];
  if (button.getAttribute("aria-label") === label) {
    return;
  }
  button.setAttribute("aria-label", label);
  button.innerHTML = propertyFlairIcon("collapse");
  button.append(text);
}

/** Collapsed from far down a long value, its row would be above the page. */
function scrollToRowTop(row: HTMLElement, scroller: HTMLElement): void {
  const above =
    scroller.getBoundingClientRect().top - row.getBoundingClientRect().top;
  if (above > 0) {
    scroller.scrollTop -= above;
  }
}
