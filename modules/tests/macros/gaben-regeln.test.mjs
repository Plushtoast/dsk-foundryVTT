import assert from "node:assert/strict"
import test from "node:test"
import CruelPlayDSK from "../../rules/automation/cruel-play.js"
import KeenQuestionDSK from "../../rules/automation/keen-question.js"
import MasterBladeDSK from "../../rules/automation/master-blade.js"

test("cruel play stops at 5 life and needs the lower life total", () => {
    assert.equal(CruelPlayDSK.allowed(7, 12), true)
    assert.equal(CruelPlayDSK.allowed(12, 12), false)
    assert.equal(CruelPlayDSK.formula(3), "2d6+6")
    assert.equal(CruelPlayDSK.dealt(8, 10), 3)
    assert.equal(CruelPlayDSK.dealt(4, 10), 0)
})

test("a master blade adds at least 1 and doubles supernatural damage", () => {
    assert.equal(MasterBladeDSK.bonus(2), 1)
    assert.equal(MasterBladeDSK.bonus(6), 2)
    assert.equal(MasterBladeDSK.adjust({ damage: 8, beforeCreature: 8, bonus: 1, unnatural: false }), 9)
    assert.equal(MasterBladeDSK.adjust({ damage: 0, beforeCreature: 8, bonus: 1, unnatural: true, zeroed: true }), 18)
})

test("a keen question stores the bonus on the target", () => {
    const actor = {
        effects: [{ disabled: false, getFlag: () => 2, flags: { dsk: { keenQuestion: 2 } } }]
    }
    assert.equal(KeenQuestionDSK.read(actor), 2)
    assert.equal(KeenQuestionDSK.read({ effects: [] }), 0)
})
