import assert from "node:assert/strict"
import test from "node:test"
import EffectOverviewDSK from "../../applications/apps/effect-overview.js"

test("a shared name inside the time window is one group", () => {
    const { tokens, groups } = EffectOverviewDSK.arrange([
        { tokenId: "a", name: "Furcht - Katze", createdTime: 1000, hidden: false },
        { tokenId: "b", name: "Furcht - Hund", createdTime: 2500, hidden: false },
        { tokenId: "c", name: "Furcht", createdTime: 9000, hidden: false }
    ])
    assert.equal(groups[0].items.length, 2)
    assert.equal(groups[0].items[0].groupId, "group-1")
    assert.equal(groups[1].items[0].groupId, "")
    assert.equal(tokens.length, 3)
})

test("a hidden effect does not join the active group", () => {
    const { groups } = EffectOverviewDSK.arrange([
        { tokenId: "a", name: "Furcht", createdTime: 1000, hidden: false },
        { tokenId: "a", name: "Furcht", createdTime: 1000, hidden: true }
    ])
    assert.equal(groups.length, 2)
    assert.equal(groups[0].items[0].groupId, "")
    assert.equal(groups[1].items[0].groupId, "")
})

test("the level step spends manual first, then the automatic part, and stops at the cap", () => {
    assert.deepEqual(EffectOverviewDSK.step({ manual: 1, auto: 2, max: 4 }, 1), { manual: 2, auto: 2, value: 4 })
    assert.deepEqual(EffectOverviewDSK.step({ manual: 1, auto: 2, max: 8 }, -2), { manual: 0, auto: 1, value: 1 })
    assert.deepEqual(EffectOverviewDSK.step({ value: 3, max: 8 }, -1), { manual: 2, auto: 0, value: 2 })
    assert.deepEqual(EffectOverviewDSK.step({ manual: 0, auto: 0, max: 8 }, -1), { manual: 0, auto: 0, value: 0 })
})
