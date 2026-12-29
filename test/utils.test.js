import test from "node:test";
import assert from "node:assert/strict";
import calculatePrice from "../src/utils/priceCalculator.js";
import escapeRegex from "../src/utils/escapeRegex.js";
import { canChangeStatus } from "../src/utils/statusRules.js";

test("calculates Standard price", () => {
  assert.equal(calculatePrice("Standard", 2), 360);
});

test("calculates Express price", () => {
  assert.equal(calculatePrice("Express", 2), 610);
});

test("rejects non-positive weight", () => {
  assert.throws(() => calculatePrice("Standard", 0), /greater than 0/);
});

test("blocks invalid status jumps", () => {
  assert.equal(canChangeStatus("Delivered", "Pending"), false);
  assert.equal(canChangeStatus("Pending", "Picked Up"), true);
});

test("escapes regex metacharacters", () => {
  assert.equal(escapeRegex("TRK.*[1]"), "TRK\\.\\*\\[1\\]");
});
