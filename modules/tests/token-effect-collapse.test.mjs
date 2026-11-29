import assert from "node:assert/strict";
import test from "node:test";
import { collapseTokenEffects } from "../documents/active-effect/token-effect-collapse.js";

const catalog = {
    inpain: { id: "inpain", name: "dsk.CONDITION.inpain", img: "icons/svg/blood.svg" },
    prone: { id: "prone", name: "dsk.CONDITION.prone", img: "icons/svg/falling.svg" },
    stunned: { id: "stunned", name: "dsk.CONDITION.stunned", img: "icons/svg/daze.svg" },
};

function effect({ id, value = null, overlay = false, img, name } = {}) {
    return {
        img: img || (id ? catalog[id]?.img : "icons/svg/aura.svg"),
        name: name || id || "Custom",
        tint: "#ffffff",
        statuses: id ? new Set([id]) : new Set(),
        flags: {
            dsk: { value },
            core: overlay ? { overlay: true } : {},
        },
    };
}

test("two levels of one condition become one icon badged with the sum", () => {
    const views = collapseTokenEffects([
        effect({ id: "inpain", value: 1 }),
        effect({ id: "inpain", value: 2 }),
    ], {}, catalog);
    assert.equal(views.length, 1);
    assert.equal(views[0].statusId, "inpain");
    assert.equal(views[0].value, 3);
    assert.equal(views[0].img, catalog.inpain.img);
});

test("several on/off effects of one condition draw one icon", () => {
    const views = collapseTokenEffects([
        effect({ id: "prone" }),
        effect({ id: "prone" }),
    ], {}, catalog);
    assert.equal(views.length, 1);
    assert.equal(views[0].statusId, "prone");
    assert.equal(views[0].value, undefined);
});

test("an overlay is the overlay and not a second icon", () => {
    const views = collapseTokenEffects([
        effect({ id: "inpain", value: 1, overlay: true }),
        effect({ id: "prone" }),
    ], {}, catalog);
    assert.equal(views.length, 2);
    assert.equal(views.filter((view) => view.overlay).length, 1);
    assert.equal(views.find((view) => view.statusId === "inpain").overlay, true);
});

test("effects that are not conditions still draw once each", () => {
    const views = collapseTokenEffects([
        effect({ name: "Aura", img: "icons/svg/aura.svg" }),
        effect({ name: "Light", img: "icons/svg/light.svg" }),
    ], {}, catalog);
    assert.deepEqual(views.map((view) => view.name), ["Aura", "Light"]);
});

test("a condition on the actor still draws when no effect icon was passed", () => {
    const views = collapseTokenEffects([], { system: { status: { stunned: 2 } } }, catalog);
    assert.equal(views.length, 1);
    assert.equal(views[0].statusId, "stunned");
    assert.equal(views[0].value, 2);
});

test("one effect of each condition stays one icon", () => {
    const views = collapseTokenEffects([
        effect({ id: "inpain", value: 1 }),
        effect({ id: "prone" }),
        effect({ name: "Aura", img: "icons/svg/aura.svg" }),
    ], {}, catalog);
    assert.deepEqual(views.map((view) => view.statusId || view.name), ["inpain", "prone", "Aura"]);
});
