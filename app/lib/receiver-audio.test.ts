import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bandQ, carrierHz, panFromX, tickMs } from "./receiver-audio.ts";

describe("hunt cues", () => {
  it("speeds the tick and raises the carrier as the scan warms", () => {
    assert.ok(tickMs(0) > tickMs(0.5) && tickMs(0.5) > tickMs(1));
    assert.ok(carrierHz(0) < carrierHz(0.5) && carrierHz(0.5) < carrierHz(1));
  });

  it("opens the band-pass as proximity rises", () => {
    assert.ok(bandQ(0) > bandQ(1));
  });

  it("pans with horizontal position", () => {
    assert.equal(panFromX(0), -1);
    assert.equal(panFromX(0.5), 0);
    assert.equal(panFromX(1), 1);
  });
});