import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FRAGMENTS,
  frequencyFor,
  normalizePath,
  proximityTo,
  stationFromPath,
  warmth,
} from "./station.ts";

describe("stationFromPath", () => {
  it("returns the same station for the same path", () => {
    assert.deepEqual(stationFromPath("/ghost"), stationFromPath("/ghost"));
    assert.deepEqual(
      stationFromPath("/deep/lost/page"),
      stationFromPath("/deep/lost/page"),
    );
  });

  it("treats trailing slashes and a missing leading slash as the same path", () => {
    assert.deepEqual(stationFromPath("/ghost/"), stationFromPath("ghost"));
  });

  it("gives different paths different stations", () => {
    const shallow = stationFromPath("/ghost");
    const nested = stationFromPath("/a/b/c");
    assert.notDeepEqual(
      [shallow.callsign, shallow.x, shallow.y, shallow.fragmentIndex],
      [nested.callsign, nested.x, nested.y, nested.fragmentIndex],
    );
  });

  it("keeps the hidden control inside the field and the fragment index in range", () => {
    for (const path of ["/ghost", "/a/b/c", "/deep/lost/page", "/"]) {
      const station = stationFromPath(path);
      assert.ok(station.x >= 0.16 && station.x <= 0.84);
      assert.ok(station.y >= 0.2 && station.y <= 0.8);
      assert.ok(station.fragmentIndex >= 0);
      assert.ok(station.fragmentIndex < FRAGMENTS.length);
      assert.equal(FRAGMENTS.length, 8);
      assert.match(station.callsign, /^[A-Z]{4}$/);
    }
  });

  it("pins known stations so the hash cannot drift", () => {
    const ghost = stationFromPath("/ghost");
    const nested = stationFromPath("/deep/lost/page");
    assert.equal(ghost.callsign, "WOLD");
    assert.equal(ghost.fragmentIndex, 4);
    assert.equal(nested.callsign, "WLOW");
    assert.equal(nested.fragmentIndex, 7);
    assert.notEqual(ghost.callsign, nested.callsign);
  });
});

describe("proximity and frequency", () => {
  it("is hottest on the control and cold far away", () => {
    assert.equal(proximityTo(0.4, 0.5, 0.4, 0.5), 1);
    assert.equal(proximityTo(0, 0, 0.9, 0.9), 0);
    assert.equal(warmth(1), "hot");
    assert.equal(warmth(0.5), "warm");
    assert.equal(warmth(0.1), "cold");
  });

  it("raises the readout as proximity rises, and stops at the ceiling", () => {
    const cold = frequencyFor(0, 36);
    const warm = frequencyFor(0.5, 36);
    const hot = frequencyFor(1, 36);
    assert.ok(cold < warm && warm < hot);
    assert.equal(cold, 4);
    assert.equal(hot, 36);
  });
});

describe("normalizePath", () => {
  it("decodes a percent-encoded path", () => {
    assert.equal(normalizePath("/night%20desk"), "/night desk");
  });
});