import assert from "node:assert/strict";
import test from "node:test";
import { outsideAnchor, outsideDirection } from "../helpers/ui/tooltip-direction.js";

test("a sheet on the left opens its tooltip to the right", () => {
    assert.equal(outsideDirection({ left: 40, right: 480 }, 1400), "RIGHT");
});

test("a sheet on the right opens its tooltip to the left", () => {
    assert.equal(outsideDirection({ left: 900, right: 1360 }, 1400), "LEFT");
});

test("the anchor sits on the outer edge, level with the row", () => {
    const panel = { left: 40, right: 480 };
    const row = { top: 200, height: 24 };
    assert.deepEqual(outsideAnchor(panel, row, "RIGHT"), { left: 480, top: 212 });
    assert.deepEqual(outsideAnchor(panel, row, "LEFT"), { left: 40, top: 212 });
});
