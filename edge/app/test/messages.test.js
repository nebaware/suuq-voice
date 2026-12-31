import test from "node:test";
import assert from "node:assert/strict";
import { languageCodes, messages, translate } from "../src/messages.js";

test("every kiosk message has all four translations and matching placeholders", () => {
  const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const [key, row] of Object.entries(messages)) {
    assert.equal(row.length, languageCodes.length, key);
    for (const [index, code] of languageCodes.entries()) {
      assert.ok(row[index]?.trim(), key + ":" + code);
      assert.deepEqual(placeholders(row[index]), placeholders(row[0]), key + ":" + code);
      assert.equal(translate(key, code), row[index].replace(/\{(\w+)\}/g, ""));
    }
  }
});

test("dynamic conflict details are interpolated in each language", () => {
  for (const code of languageCodes) {
    const text = translate("cloudVersion", code, { version: 5, remaining: 26 });
    assert.match(text, /5/);
    assert.match(text, /26/);
    assert.doesNotMatch(text, /\{/);
  }
});
