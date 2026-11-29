import assert from "node:assert/strict";
import test from "node:test";
import { outsideDirection } from "../helpers/ui/tooltip-direction.js";

test("a sheet on the left opens its tooltip to the right", () => {
    assert.equal(outsideDirection({ left: 40, right: 480 }, 1400), "RIGHT");
});

test("a sheet on the right opens its tooltip to the left", () => {
    assert.equal(outsideDirection({ left: 900, right: 1360 }, 1400), "LEFT");
});
