# Decisions by the owner

One line each, grouped by subject, newest first. A new decision is added here;
one that no longer holds is removed. What [DESIGN.md](../packages/markdown/DESIGN.md),
[PARITY.md](../packages/markdown/docs/PARITY.md),
[OBSIDIAN_REVEAL_RULES.md](../packages/markdown/docs/OBSIDIAN_REVEAL_RULES.md) or a
plugin README already records is not repeated, and a deliberate difference
recorded there still holds.

## Standing rules

- 2026-12-24: No backward compatibility with earlier versions is kept.
- 2026-12-24: Files and folders whose name starts with a dot are not indexed and nothing links into them, as in Obsidian.
- 2026-12-24: Where VSCodian and Obsidian 1.16 differ, VSCodian follows Obsidian unless this file says otherwise.

## Scope

- 2026-11-21: No drawing in notes: the sketch plugin and `packages/ink` left `main` with the hosts outside VS Code.
- 2026-10-27: No Obsidian community plugin runtime, for its cost; plugins are VS Code extensions on VSCodian's API (#385).

## PDF

- 2026-12-24: A note's link to a place in a PDF highlights it there, as Obsidian's PDF++ plugin does, in every form such a link is written.
- 2026-12-24: The good features of PDF++ belong in VSCodian.

## Speed

- 2026-12-15: A feature adds no time to activation; work a view needs waits until after it (PDF backlinks).
- 2026-11-27: No animation, skeleton or reserved space may add time before the editor is usable.
- 2026-11-06: Opening speed comes first: notes open directly in VSCodian, not in the text editor to be reclaimed.

## Editor

- 2027-01-02: Let people search property values at any list size. Hide a lone suggestion that only repeats the current text. Offer only tags from YAML in property autocomplete, so number references and copied tables stay out of the picker. Inline tags still work in search and in body completion.
- 2026-12-29: A property that is only a note's path from the vault's root (`superseded_by: /projects/a.md`) opens that note, where Obsidian shows text.
- 2026-12-29: A property whose value is cut off has a button in the free space under its name that expands and shrinks it; Obsidian has none.
- 2026-12-29: In an open table cell only the element at the caret shows its Markdown, not the whole cell, as in Obsidian.
- 2026-12-05: The selection and the caret take VS Code's own colours; their shapes are Obsidian's.
- 2026-10-18: No space above a note's first line, where Obsidian leaves 32 px.
- 2026-10-18: The table cell being edited is marked by a glow, not a fill, so text selected in it shows.
