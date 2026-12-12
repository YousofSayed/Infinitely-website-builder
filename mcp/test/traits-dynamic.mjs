// Dynamic trait lifecycle on the selected component must go through the
// component's own trait API, keep values primitive, sync attribute-role traits,
// broadcast infinitely:layers:update, and avoid store writes itself (avoidStore).
// No app, renderer, or live WordPress is required.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { traitsGet, traitsSet } from "../../src/desktop/mcpBuilderRecords.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");

// src/desktop/mcpBuilderRecords.js resolves the selection with
// editor.getSelected() only (selectedComponent), so this simple fake mirrors
// the real contract. Traits are GrapesJS-shaped records exposing get/set and
// an attributes map of {name, label, type, role, ...}.
function fakeTrait(definition) {
  return {
    attributes: { ...definition },
    get(key) { return this.attributes[key]; },
    set(key, value, opts) {
      this.attributes[key] = value;
      this._setOpts = opts ?? null;
    },
  };
}

function fakeComponent({ id, attributes = {}, traits = [] }) {
  return {
    _id: id,
    _attributes: { ...attributes },
    _traits: traits.map(fakeTrait),
    _addTraitOpts: null,
    _removeTraitOpts: null,
    _addAttributesOpts: null,
    getId() { return this._id; },
    getAttributes() { return this._attributes; },
    addAttributes(next, opts) {
      this._attributes = { ...this._attributes, ...next };
      this._addAttributesOpts = opts ?? null;
    },
    getTraits() { return this._traits; },
    getTrait(name) { return this._traits.find((trait) => trait.get("name") === name) || null; },
    addTrait(definition, opts) {
      const trait = fakeTrait(definition);
      this._traits.push(trait);
      this._addTraitOpts = opts ?? null;
      return trait;
    },
    removeTrait(name, opts) {
      this._traits = this._traits.filter((trait) => trait.get("name") !== name);
      this._removeTraitOpts = opts ?? null;
    },
  };
}

function fakeEditor(component) {
  const events = [];
  return {
    events,
    getSelected: () => component,
    trigger(event) { events.push(event); },
  };
}

// 1. traitsGet lists registered traits with name/label/type/value and falls
// back to component attributes when the trait carries no value of its own.
const component = fakeComponent({
  id: "cta-button",
  attributes: { type: "button", href: "https://example.com" },
  traits: [
    { name: "hide", label: "Hide", type: "checkbox", role: "attribute", value: "false" },
    { name: "href", label: "Link", type: "text", role: "attribute" },
  ],
});
const editor = fakeEditor(component);

const listing = traitsGet(editor);
assert.equal(listing.componentId, "cta-button");
assert.equal(listing.truncated, false);
assert.deepEqual(listing.traits.map((entry) => entry.name), ["hide", "href"]);
assert.ok(listing.traits.every((entry) => "name" in entry && "label" in entry && "type" in entry && "value" in entry));
assert.equal(listing.traits[0].label, "Hide");
assert.equal(listing.traits[0].type, "checkbox");
assert.equal(listing.traits[0].value, "false");
assert.equal(listing.traits[0].attributeValue, null);
// "href" has no trait value: the read falls back to the component attribute.
assert.equal(listing.traits[1].value, "https://example.com");
assert.equal(listing.traits[1].attributeValue, "https://example.com");

// 2. operation "set" updates an existing trait, syncs the attribute when
// role==="attribute", and broadcasts. The "set" record itself returns
// {updated, value}; the post-operation trait list is the verification
// contract, checked here through a fresh traitsGet.
const setResult = traitsSet(editor, { name: "hide", value: true });
assert.equal(setResult.operation, "set");
assert.equal(setResult.updated, true);
assert.equal(setResult.value, "true");
assert.equal(setResult.componentId, "cta-button");
const hideTrait = component.getTrait("hide");
assert.equal(hideTrait.get("value"), "true");
assert.equal(hideTrait._setOpts?.avoidStore, true, "trait.set must pass avoidStore");
assert.equal(component.getAttributes().hide, "true");
assert.equal(component._addAttributesOpts?.avoidStore, true, "attribute sync must pass avoidStore");
assert.ok(editor.events.includes("infinitely:layers:update"));
const afterSet = traitsGet(editor);
assert.equal(afterSet.traits[0].value, "true");
assert.equal(afterSet.traits[0].attributeValue, "true");

// String values keep the component attribute raw and store the trait value
// JSON-encoded, exactly like the real trait model.
const hrefResult = traitsSet(editor, { name: "href", value: "https://infinitely.studio" });
assert.equal(hrefResult.operation, "set");
assert.equal(hrefResult.value, "https://infinitely.studio");
assert.equal(component.getAttributes().href, "https://infinitely.studio");
assert.equal(component.getTrait("href").get("value"), '"https://infinitely.studio"');

// 3. operation "add" creates a new trait with label/type/options, sets its
// initial value, returns the updated list, and is then visible via traitsGet.
const addResult = traitsSet(editor, {
  name: "data-track",
  operation: "add",
  label: "Track Event",
  type: "select",
  role: "attribute",
  options: ["click", "view"],
  value: "click",
});
assert.equal(addResult.operation, "add");
assert.equal(addResult.updated, true);
assert.equal(component._addTraitOpts?.avoidStore, true, "addTrait must pass avoidStore");
const added = component.getTrait("data-track");
assert.equal(added.get("name"), "data-track");
assert.equal(added.get("label"), "Track Event");
assert.equal(added.get("type"), "select");
assert.equal(added.get("role"), "attribute");
assert.deepEqual(added.get("options"), [
  { id: "click", label: "click" },
  { id: "view", label: "view" },
]);
assert.equal(added.get("value"), "click");
assert.equal(component.getAttributes()["data-track"], "click");
assert.ok(
  addResult.traits.some((entry) => entry.name === "data-track" && entry.label === "Track Event" && entry.type === "select"),
  "add must return the post-operation trait list",
);
assert.ok(traitsGet(editor).traits.some((entry) => entry.name === "data-track"));

// 4. operation "remove" deletes the trait; it disappears from the returned
// list and from traitsGet.
const removeResult = traitsSet(editor, { name: "data-track", operation: "remove" });
assert.equal(removeResult.operation, "remove");
assert.equal(removeResult.updated, true);
assert.equal(component._removeTraitOpts?.avoidStore, true, "removeTrait must pass avoidStore");
assert.equal(removeResult.traits.some((entry) => entry.name === "data-track"), false);
assert.equal(component.getTrait("data-track"), null);
assert.equal(traitsGet(editor).traits.some((entry) => entry.name === "data-track"), false);

// Every mutation on this flow broadcast the layers update exactly once.
assert.equal(editor.events.filter((event) => event === "infinitely:layers:update").length, 4);

// 5. "set" on a missing trait throws TRAIT_NOT_FOUND listing available traits.
assert.throws(
  () => traitsSet(editor, { name: "missing" }),
  (error) =>
    error.code === "TRAIT_NOT_FOUND" &&
    Array.isArray(error.details?.available) &&
    error.details.available.includes("hide") &&
    error.details.available.includes("href"),
);

// 6. Object values are rejected with INVALID_TRAIT_VALUE on set and add, and
// an empty selection throws NO_SELECTION from the same resolution path.
const fresh = fakeComponent({ id: "fresh", traits: [{ name: "title", label: "Title", type: "text" }] });
const freshEditor = fakeEditor(fresh);
assert.throws(() => traitsSet(freshEditor, { name: "title", value: { nested: true } }), (error) => error.code === "INVALID_TRAIT_VALUE");
assert.throws(() => traitsSet(freshEditor, { name: "title", value: ["a"] }), (error) => error.code === "INVALID_TRAIT_VALUE");
assert.throws(() => traitsSet(freshEditor, { name: "title", value: null }), (error) => error.code === "INVALID_TRAIT_VALUE");
assert.throws(() => traitsSet(freshEditor, { name: "extra", operation: "add", value: {} }), (error) => error.code === "INVALID_TRAIT_VALUE");
assert.throws(() => traitsGet({}), (error) => error.code === "NO_SELECTION");

// 7. Source-level contract: the records module broadcasts the layers event and
// never persists itself (avoidStore), and the renderer tool documents the
// add/remove/set operations for inf_traits_set.
const recordsSource = readFileSync(path.join(repo, "src/desktop/mcpBuilderRecords.js"), "utf8");
assert.ok(recordsSource.includes("infinitely:layers:update"), "records module must broadcast infinitely:layers:update");
assert.ok(recordsSource.includes("avoidStore"), "records module must apply mutations with avoidStore");

const rendererToolsSource = readFileSync(path.join(repo, "mcp/src/renderer-tools.js"), "utf8");
const traitsToolStart = rendererToolsSource.indexOf('"inf_traits_set"');
const traitsTool = rendererToolsSource.slice(traitsToolStart, traitsToolStart + 2400);
assert.ok(traitsToolStart >= 0, "inf_traits_set registration not found");
for (const operation of ["set", "add", "remove"]) {
  assert.ok(traitsTool.includes(`operation:'${operation}'`), `inf_traits_set docs must document operation:'${operation}'`);
}
assert.match(traitsTool, /operation:\s*z\.enum\(\[\s*"set",\s*"add",\s*"remove"/);

console.log(
  "OK: traitsGet listing with attribute-value fallback; set/add/remove lifecycle with avoidStore, attribute-role sync, and infinitely:layers:update broadcast; TRAIT_NOT_FOUND, INVALID_TRAIT_VALUE, and NO_SELECTION guards; source contracts verified.",
);
