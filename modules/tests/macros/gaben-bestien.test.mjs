import assert from "node:assert/strict"
import test from "node:test"
import BatFormDSK from "../../rules/automation/bat-form.js"
import BloodHealDSK from "../../rules/automation/blood-heal.js"
import PreyDSK from "../../rules/automation/prey.js"
import RaisedDeadDSK from "../../rules/automation/raised-dead.js"

test("blood healing stays inside the remaining life", () => {
    assert.equal(BloodHealDSK.formula(5), "2d6+3")
    assert.equal(BloodHealDSK.gained(8, 12, 9), 4)
    assert.equal(BloodHealDSK.gained(12, 12, 7), 0)
})

test("prey bonus applies only for the caster who marked the target and holds the spear", () => {
    assert.equal(PreyDSK.bonus({ bonus: 4, caster: "a" }, { bonus: 1 }, "a"), 4)
    assert.equal(PreyDSK.bonus({ bonus: 4, caster: "a" }, { bonus: 1 }, "b"), 0)
    assert.equal(PreyDSK.bonus({ bonus: 4, caster: "a" }, null, "a"), 0)
})

test("a bat form blocks only ahnengaben, and raised dead stops at twice the quality step", () => {
    const actor = { effects: [{ disabled: false, name: "Fledermausleib" }] }
    assert.equal(BatFormDSK.blocks(actor, { type: "ahnengabe" }), true)
    assert.equal(BatFormDSK.blocks(actor, { type: "skill" }), false)
    assert.equal(RaisedDeadDSK.limit(3), 6)
    assert.equal(RaisedDeadDSK.defeated({ effects: [{ statuses: new Set(["dead"]) }] }), true)
    assert.equal(RaisedDeadDSK.defeated({ effects: [{ statuses: ["rooted"] }] }), false)
})
