import { Compartment, type EditorState } from "@codemirror/state";
import type { Extension, StateEffect } from "@codemirror/state";
import { EditorView, ViewPlugin } from "@codemirror/view";
import { pointerSelectionTracking } from "../../webview/ui/pointer-selection";
import {
  knownNotes,
  linkStatusOf,
  setKnownNotes,
  setUnresolved,
  unresolvedLinks,
} from "../links/api";
import type { RenderService } from "../render/api";
import { clickPositionSync, pointerDragPosition } from "./click-position";
import { documentTree } from "./document-tree";
import { htmlRenderer } from "./inline-html";
import { hybridInline } from "./inline-plugin";
import { inlineRenderers, persistentNodesCarry } from "./registry";

/** The note's inline renderers, in an editor that holds a part of the note. */
const noteRenderers = new Compartment();
const nestedEditors = new WeakMap<EditorView, Set<EditorView>>();

function renderersOf(note: EditorState): Extension {
  return note
    .facet(inlineRenderers)
    .filter((renderer) => !renderer.needsWholeNote)
    .map((renderer) => inlineRenderers.of(renderer));
}

/** What draws a part of `note` in an editor of its own (a table's cell). */
export function nestedInlinePreview(
  note: EditorView,
  render: RenderService,
): Extension {
  return [
    documentTree,
    pointerSelectionTracking,
    clickPositionSync,
    pointerDragPosition,
    persistentNodesCarry,
    linkStatusOf(note.state),
    noteRenderers.of(renderersOf(note.state)),
    htmlRenderer.of(render),
    hybridInline,
    ViewPlugin.define((view) => {
      const editors = nestedEditors.get(note) ?? new Set();
      nestedEditors.set(note, editors.add(view));
      return { destroy: () => editors.delete(view) };
    }),
  ];
}

/** What an editor inside the note must take over from the note's new state. */
function noteChanges(
  before: EditorState,
  after: EditorState,
): StateEffect<unknown>[] {
  const effects: StateEffect<unknown>[] = [];
  // A plugin that stopped takes its renderers with it: drawing with one throws.
  if (before.facet(inlineRenderers) !== after.facet(inlineRenderers)) {
    effects.push(noteRenderers.reconfigure(renderersOf(after)));
  }
  const unresolved = after.field(unresolvedLinks, false);
  if (unresolved && unresolved !== before.field(unresolvedLinks, false)) {
    effects.push(setUnresolved.of(unresolved));
  }
  const known = after.field(knownNotes, false);
  if (known && known !== before.field(knownNotes, false)) {
    effects.push(setKnownNotes.of(known));
  }
  return effects;
}

/** In the note's editor: its open cells follow its renderers and link status. */
export const nestedEditorsFollowNote = EditorView.updateListener.of(
  ({ view, startState, state }) => {
    const editors = nestedEditors.get(view);
    if (!editors?.size) {
      return;
    }
    const effects = noteChanges(startState, state);
    if (effects.length > 0) {
      editors.forEach((editor) => editor.dispatch({ effects }));
    }
  },
);
