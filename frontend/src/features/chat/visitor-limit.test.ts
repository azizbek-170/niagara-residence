import assert from "node:assert/strict";
import { test } from "node:test";
import { visitorAllowed } from "./visitor-limit.ts";

test("9-savol rad etiladi, bir daqiqadan keyin yana ruxsat", () => {
  for (let i = 0; i < 8; i++) assert.equal(visitorAllowed("a", 1_000), true);
  assert.equal(visitorAllowed("a", 2_000), false);
  assert.equal(visitorAllowed("b", 2_000), true);
  assert.equal(visitorAllowed("a", 61_001), true);
});
