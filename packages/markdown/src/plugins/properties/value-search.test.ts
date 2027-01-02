import test from "node:test";
import assert from "node:assert/strict";
import { metadata } from "../../markdown/metadata";
import { vaultPropertyValues } from "../../markdown/properties/value-candidates";
import { propertySearch } from "../../markdown/properties/value-search";

test("only explicit YAML tag values feed property search, not inline tags or synthetic parents", () => {
  const note = metadata(
    "---\nTAGS: ['#Project/Home', 'fancy tag', 12, '  #Space  ', '123']\n---\n#inline #356、",
  );
  assert.ok(note.tags.some(({ tag }) => tag === "inline"));
  const pool = vaultPropertyValues(
    [
      note.frontmatter,
      { tags: "Project/Home" },
      { Tags: ["project/home", "project/home", ""] },
      { tag: "not-plural" },
      undefined,
    ],
    "Tags",
  );
  assert.deepEqual(pool, ["Project/Home", "Space"]);
});

test("each note has one vote, and a closer match beats a frequent one", () => {
  const pool = vaultPropertyValues(
    [
      { state: ["redo", "redo", "redo"] },
      { state: "Done" },
      { state: "Done" },
      { state: "do" },
    ],
    "state",
  );
  assert.deepEqual(pool, ["Done", "do", "redo"]);
  assert.deepEqual(propertySearch(pool)("do").matches, ["do", "Done", "redo"]);
});

test("spacing and case, word starts, initials, substrings and typos have distinct priority", () => {
  const lookup = propertySearch([
    "xargocd",
    "argoxd",
    "Argo-CD-Tips",
    "Argo_CD",
    "ARGOCD",
    "argocd",
  ]);
  assert.deepEqual(lookup("argocd").matches, [
    "argocd",
    "ARGOCD",
    "Argo_CD",
    "Argo-CD-Tips",
    "xargocd",
    "argoxd",
  ]);
  assert.equal(lookup("  argo cd  ").matches[0], "Argo_CD");
  assert.deepEqual(
    propertySearch(["reagent", "llm-agent", "agent-kit"])("agent").matches,
    ["agent-kit", "llm-agent", "reagent"],
  );
  assert.deepEqual(
    propertySearch(["Release_Candidate", "unrelated"])("rc").matches,
    ["Release_Candidate"],
  );
  assert.deepEqual(propertySearch(["部署-验证"])("部署 验证").matches, [
    "部署-验证",
  ]);
});

test("one insertion, deletion, substitution or swap is allowed only for longer searches", () => {
  const lookup = propertySearch(["search"]);
  for (const text of ["searrch", "serch", "seurch", "seacrh"]) {
    assert.deepEqual(
      lookup(text),
      { matches: ["search"], typoOnly: true },
      text,
    );
  }
  assert.deepEqual(lookup("sirch").matches, []);
  assert.deepEqual(propertySearch(["cat"])("cot").matches, []);
  assert.deepEqual(propertySearch(["笔记整理"])("笔记理整").matches, [
    "笔记整理",
  ]);
});

test("search includes matches beyond the first fifty rows and handles a single choice", () => {
  const lookup = propertySearch(
    Array.from({ length: 80 }, (_, i) => "item-" + i),
  );
  assert.equal(lookup("").matches.length, 50);
  assert.equal(lookup("item79").matches[0], "item-79");
  assert.deepEqual(propertySearch(["solo"])("so").matches, ["solo"]);
});
