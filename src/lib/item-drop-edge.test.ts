import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gridTrackCount, itemDropEdge } from "./item-drop-edge.ts";

const rect = { left: 100, top: 200, width: 300, height: 100 };

describe("gridTrackCount", () => {
  it("conta as trilhas do grid-template-columns calculado", () => {
    assert.equal(gridTrackCount("272px 272px 272px"), 3);
    assert.equal(gridTrackCount("304px"), 1);
  });
  it("sem grade (none/vazio) é uma trilha", () => {
    assert.equal(gridTrackCount("none"), 1);
    assert.equal(gridTrackCount(""), 1);
  });
});

describe("itemDropEdge", () => {
  it("em lista de uma trilha decide pela metade vertical", () => {
    assert.deepEqual(itemDropEdge({ x: 390, y: 210 }, rect, 1), { edge: "above", axis: "y" });
    assert.deepEqual(itemDropEdge({ x: 110, y: 290 }, rect, 1), { edge: "below", axis: "y" });
  });
  it("em grade de várias trilhas decide pela metade horizontal (antes/depois na leitura)", () => {
    assert.deepEqual(itemDropEdge({ x: 120, y: 290 }, rect, 3), { edge: "above", axis: "x" });
    assert.deepEqual(itemDropEdge({ x: 380, y: 210 }, rect, 3), { edge: "below", axis: "x" });
  });
});
