// Extraction pipeline tests: three languages, price bounds, degraded input.
import { test } from "node:test";
import assert from "node:assert/strict";
import { extractListing } from "../src/ai/extract.js";

test("extracts Afaan Oromo voice transcript (fixture orm_mango)", () => {
  const r = extractListing("Mangoo kiloo 20 ni jira, Ashewaa keessaa, 65 birr.", "orm");
  assert.equal(r.draft.product, "mango");
  assert.equal(r.draft.quantity, 20);
  assert.equal(r.draft.unit, "kg");
  assert.equal(r.draft.unitPriceBirr, 65);
  assert.equal(r.draft.location, "ashewa");
  assert.equal(r.priceFlag, null);
  assert.equal(r.confidence, 100);
});

test("extracts Amharic voice transcript (fixture am_papaya)", () => {
  const r = extractListing("ፓፓያ ኪሎ 15 አለኝ፣ አሸዋ ገበያ፣ 70 ብር።", "am");
  assert.equal(r.draft.product, "papaya");
  assert.equal(r.draft.quantity, 15);
  assert.equal(r.draft.unitPriceBirr, 70);
  assert.equal(r.draft.location, "ashewa");
});

test("extracts Somali voice transcript (fixture som_banana)", () => {
  const r = extractListing("Moos kiilo 30 ayaa haysta, suuqa Taiwan, 55 birr.", "som");
  assert.equal(r.draft.product, "banana");
  assert.equal(r.draft.quantity, 30);
  assert.equal(r.draft.unitPriceBirr, 55);
  assert.equal(r.draft.location, "taiwan");
});

test("flags out-of-range prices (guardrail 2)", () => {
  const r = extractListing("Mangoo kiloo 5, Ashewaa, 5000 birr.", "orm");
  assert.equal(r.draft.product, "mango");
  assert.equal(r.priceFlag, "out_of_range");
});

test("English typed input without currency marker", () => {
  const r = extractListing("mango 20 kg ashewa 65", "en");
  assert.equal(r.draft.product, "mango");
  assert.equal(r.draft.quantity, 20);
  assert.equal(r.draft.unitPriceBirr, 65);
});

test("Amharic word order without currency marker (unit first)", () => {
  const r = extractListing("ማንጎ ኪሎ 10 አሸዋ 80", "am");
  assert.equal(r.draft.product, "mango");
  assert.equal(r.draft.quantity, 10);
  assert.equal(r.draft.unitPriceBirr, 80);
});

test("unrecognised product yields low-confidence draft (guardrail 1)", () => {
  const r = extractListing("something unclear 12", "am");
  assert.equal(r.draft.product, null);
  assert.ok(r.confidence < 100);
});
