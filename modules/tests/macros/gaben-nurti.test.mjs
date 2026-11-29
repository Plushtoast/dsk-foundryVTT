import assert from "node:assert/strict"
import test from "node:test"
import ClarityMilkDSK from "../../rules/automation/clarity-milk.js"
import HangoverDSK from "../../rules/automation/hangover.js"
import NurtiBowlDSK from "../../rules/automation/nurti-bowl.js"

test("clarity milk removes at most the current stun and the quality step", () => {
    assert.equal(ClarityMilkDSK.taken(4, 2), 2)
    assert.equal(ClarityMilkDSK.taken(1, 6), 1)
    assert.equal(ClarityMilkDSK.taken(0, 3), 0)
})

test("a nurti bowl eases cooking by half the quality step and is found on the item", () => {
    assert.equal(NurtiBowlDSK.ease(1), 1)
    assert.equal(NurtiBowlDSK.ease(5), 3)
    const actor = {
        items: [{ effects: [{ disabled: false, name: "Nurtis Schale" }] }],
        effects: []
    }
    assert.equal(NurtiBowlDSK.present(actor), true)
    assert.equal(NurtiBowlDSK.present({ items: [], effects: [] }), false)
})

test("a hangover waits with the same pain and hours", () => {
    assert.deepEqual(HangoverDSK.pending(4), { pain: 4, hours: 4 })
    assert.deepEqual(HangoverDSK.read({ effects: [{ disabled: false, flags: { dsk: { hangover: { pain: 2, hours: 2 } } } }] }), { pain: 2, hours: 2 })
})
