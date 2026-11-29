import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import DauerDSK from "../../macros/framework/dauer.js"
import SichtDSK from "../../macros/framework/sicht.js"
import WesenDSK from "../../macros/framework/wesen.js"

const de = JSON.parse(readFileSync(new URL("../../../lang/de.json", import.meta.url), "utf8"))
globalThis.game = {
    i18n: {
        localize(key) {
            return key.split(".").slice(1).reduce((node, part) => node?.[part], de.dsk) ?? key
        }
    }
}

test("duration follows the ahnengabe stat line", () => {
    assert.deepEqual(DauerDSK.parse("QS x 5 Kampfrunden", 3).duration, { value: 15, units: "rounds" })
    assert.deepEqual(DauerDSK.parse("QS x 30 Minuten", 2).duration, { value: 60, units: "minutes" })
    assert.deepEqual(DauerDSK.parse("QS Minuten", 4).duration, { value: 4, units: "minutes" })
    assert.deepEqual(DauerDSK.parse("QS in Stunden", 2).duration, { value: 2, units: "hours" })
    assert.equal(DauerDSK.parse("sofort", 6).duration, null)
    assert.equal(DauerDSK.parse("bis zur Rast", 1).unknown, true)
})

test("whiskers use tremor and see invisibility at QS/2", () => {
    const changes = SichtDSK.whiskers(5)
    const range = Object.fromEntries(changes.map(change => [change.key, change.value]))
    assert.equal(range["token.detectionModes.feelTremor.range"], 2.5)
    assert.equal(range["token.detectionModes.feelTremor.enabled"], true)
    assert.equal(range["token.detectionModes.seeInvisibility.range"], 2.5)
    assert.equal(range["token.detectionModes.seeInvisibility.enabled"], true)
    assert.equal(range["token.sight.enabled"], true)
    assert.equal(range["token.detectionModes.basicSight.range"], undefined)
})

test("invisible view keeps the token sight range", () => {
    const changes = SichtDSK.invisibleView(SichtDSK.sightRange({ document: { sight: { range: 12 } } }))
    const see = changes.find(change => change.key === "token.detectionModes.seeInvisibility.range")
    assert.equal(see.value, 12)
    assert.equal(SichtDSK.sightRange(null), SichtDSK.fallbackRange)
})

test("a full recolor tints the token texture", () => {
    assert.deepEqual(SichtDSK.tint("#112233"), [{ key: "token.texture.tint", type: "override", value: "#112233" }])
})

test("target category only reports a mismatch", () => {
    const character = { type: "character", system: { details: { species: "Mensch" } } }
    assert.equal(WesenDSK.mismatches(character, { system: { targetCategory: "Erwachte, Menschen" } }), false)
    assert.equal(WesenDSK.mismatches(character, { system: { targetCategory: "Geist" } }), true)
    assert.equal(WesenDSK.mismatches(character, { system: { targetCategory: "" } }), false)
})
