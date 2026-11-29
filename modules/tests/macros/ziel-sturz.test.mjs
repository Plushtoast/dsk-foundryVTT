import assert from "node:assert/strict"
import test from "node:test"
import ChargedStrikeDSK from "../../rules/automation/charged-strike.js"
import GlyphZoneDSK from "../../rules/automation/glyph-zone.js"
import LinkedItemDSK from "../../rules/automation/linked-item.js"
import PeacefulAuraDSK from "../../rules/automation/peaceful-aura.js"
import SharedPainDSK from "../../rules/automation/shared-pain.js"
import SparkPeltDSK from "../../rules/automation/spark-pelt.js"
import QsDSK from "../../macros/framework/qs.js"
import ReichweiteDSK from "../../macros/framework/reichweite.js"
import SturzDSK from "../../macros/framework/sturz.js"
import WesenDSK from "../../macros/framework/wesen.js"

test("range words stay on ReichweiteDSK", () => {
    assert.equal(ReichweiteDSK.steps("16 Schritt"), 16)
    assert.equal(ReichweiteDSK.steps("8 Schritt"), 8)
    assert.equal(ReichweiteDSK.steps("Berührung"), null)
    assert.equal(ReichweiteDSK.steps("selbst"), null)
    assert.equal(ReichweiteDSK.steps("tbBerührungd"), null)
    assert.equal(ReichweiteDSK.keep(16, 16), true)
    assert.equal(ReichweiteDSK.keep(17, 16), false)
    assert.equal(ReichweiteDSK.keep(null, 16), true)
    assert.equal(ReichweiteDSK.meters("QS x 20 Meter", 3), 60)
    assert.equal(ReichweiteDSK.meters("16 Schritt", 3), null)
    assert.equal(ReichweiteDSK.compass({ x: 0, y: 0 }, { x: 0, y: -10 }), "N")
    assert.equal(ReichweiteDSK.compass({ x: 0, y: 0 }, { x: 10, y: 0 }), "O")
})

test("shared pain, spark pelt, peaceful aura, and a glyph area stay within the rules", () => {
    assert.deepEqual(SharedPainDSK.halves(5), { self: 2, partner: 3 })
    assert.deepEqual(SharedPainDSK.halves(4), { self: 2, partner: 2 })
    assert.deepEqual(PeacefulAuraDSK.penalty(2), { willpower: 8, attack: 2 })
    assert.equal(GlyphZoneDSK.fits(3, 4), true)
    assert.equal(GlyphZoneDSK.fits(4, 4), false)
    const spark = SparkPeltDSK.stored({
        effects: [{ disabled: false, getFlag: () => 3, flags: { dsk: { sparkPelt: 3 } } }]
    })
    assert.equal(spark.damage, 3)
    const link = SharedPainDSK.share({
        effects: [{ disabled: false, getFlag: () => ({ role: "source", partner: "Actor.1" }), flags: { dsk: { sharedPain: { role: "source", partner: "Actor.1" } } } }]
    }, 5)
    assert.equal(link.partner, "Actor.1")
    assert.equal(link.self, 2)
})

test("fall distance drops by two steps per QS", () => {
    assert.equal(SturzDSK.reduction(3), 6)
    assert.equal(SturzDSK.reduce(10, 3), 4)
    assert.equal(SturzDSK.reduce(3, 3), 0)
    assert.equal(SturzDSK.heightReduction({ system: { fallingHeightReduction: 4 } }), 4)
})

test("one falling die per full two steps, then ground, body control, and a controlled jump", () => {
    const parts = SturzDSK.parts({ height: 7, reduction: 4, ground: -2, quality: 1, controlled: true })
    assert.equal(parts.effective, 3)
    assert.equal(parts.dice, 1)
    assert.equal(parts.skill, 3)
    assert.equal(parts.jump, 3)
    assert.equal(SturzDSK.total(8, parts), 0)
    assert.equal(SturzDSK.dice(4), 2)
    assert.equal(SturzDSK.dice(1), 0)
    assert.equal(SturzDSK.total(10, SturzDSK.parts({ height: 4, ground: 2 })), 12)
    assert.equal(SturzDSK.ground(9), 4)
})

test("half a quality step rounds", () => {
    assert.equal(QsDSK.half(1), 1)
    assert.equal(QsDSK.half(5), 3)
    assert.equal(QsDSK.half(0), 0)
})

test("a living category matches a creature", () => {
    assert.equal(WesenDSK.checkTarget({ type: "creature" }, "Lebewesen"), true)
    assert.equal(WesenDSK.checkTarget({ type: "character", system: { details: { species: "Katze" } } }, "Geist"), false)
})

test("a charged strike matches only the stored blade", () => {
    const actor = {
        items: [{ name: "Zahnschwert", system: { worn: { value: true } }, effects: [{ name: "Meisterklinge" }] }],
        effects: [{
            disabled: false,
            name: "Blitzschlag",
            flags: { dsk: { chargedStrike: { weapon: "Zahnschwert", bonus: 4, name: "Blitzschlag" } } }
        }]
    }
    assert.equal(ChargedStrikeDSK.markedWeapon(actor), "Zahnschwert")
    assert.equal(ChargedStrikeDSK.pending(actor, "Zahnschwert").bonus, 4)
    assert.equal(ChargedStrikeDSK.pending(actor, "Dolch"), null)
})

test("a linked item id is read from the effect flag", () => {
    assert.equal(LinkedItemDSK.idOf({ flags: { dsk: { linkedItem: "abc" } } }), "abc")
    assert.equal(LinkedItemDSK.idOf({}), "")
})
