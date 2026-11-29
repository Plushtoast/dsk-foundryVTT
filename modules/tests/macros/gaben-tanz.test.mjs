import assert from "node:assert/strict"
import test from "node:test"
import BlackCatDSK from "../../rules/automation/black-cat.js"
import BladeDanceDSK from "../../rules/automation/blade-dance.js"
import WhiteSpearDSK from "../../rules/automation/white-spear.js"

test("a black cat takes half the fate points and stops at zero", () => {
    assert.equal(BlackCatDSK.taken(0, 4), 0)
    assert.equal(BlackCatDSK.taken(1, 5), 1)
    assert.equal(BlackCatDSK.taken(4, 5), 3)
})

test("the blade dance stores the willpower and attack penalty and sees the veil", () => {
    assert.deepEqual(BladeDanceDSK.penalty(2), { willpower: 8, attack: 2, name: "Tanz der Klingen" })
    const actor = {
        items: [{ effects: [{ disabled: false, name: "Aphasmas Schleier" }] }],
        effects: [{ disabled: false, flags: { dsk: { bladeDance: { attack: 2 } } } }]
    }
    assert.equal(BladeDanceDSK.wearing(actor, "Aphasmas Schleier"), true)
    assert.equal(BladeDanceDSK.blocks(actor), true)
})

test("a white spear adds at least 1 and doubles a zeroed ghost or undead", () => {
    assert.equal(WhiteSpearDSK.bonus(2), 1)
    assert.equal(WhiteSpearDSK.bonus(6), 2)
    assert.equal(WhiteSpearDSK.adjust({ damage: 0, beforeCreature: 6, bonus: 1, hunted: true, zeroed: true }), 14)
    assert.equal(WhiteSpearDSK.adjust({ damage: 6, beforeCreature: 6, bonus: 1, hunted: false }), 7)
})
