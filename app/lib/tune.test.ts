import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  LOCK_MHZ,
  beatHz,
  dialStart,
  isLocked,
  letterCount,
  resolveText,
  snapMhz,
  suggestRoute,
} from "./tune.ts";

describe("detent and beat", () => {
  it("snaps to a tenth and locks only at 40.4", () => {
    assert.equal(snapMhz(40.36), 40.4);
    assert.equal(isLocked(40.4), true);
    assert.equal(isLocked(40.5), false);
    assert.equal(beatHz(LOCK_MHZ), 0);
  });

  it("slows the beat as the dial nears 40.4", () => {
    assert.ok(beatHz(38) > beatHz(39.6));
    assert.ok(beatHz(39.6) > beatHz(40.3));
    assert.ok(beatHz(40.3) > beatHz(40.4));
  });

  it("starts off the lock for either side of the scale", () => {
    assert.equal(isLocked(dialStart(0.2)), false);
    assert.equal(isLocked(dialStart(0.8)), false);
    assert.ok(dialStart(0.2) < LOCK_MHZ);
    assert.ok(dialStart(0.8) > LOCK_MHZ);
  });
});

describe("transmission and route", () => {
  it("resolves scrambled letters from the start of the line", () => {
    const text = "Ab c";
    assert.equal(letterCount(text), 3);
    assert.equal(resolveText(text, 0)[0], "#");
    assert.equal(resolveText(text, 3), "Ab c");
  });

  it("suggests the only live route", () => {
    assert.deepEqual(suggestRoute("/ghost"), { href: "/", name: "the main broadcast" });
    assert.equal(suggestRoute("/deep/lost/page").href, "/");
  });
});