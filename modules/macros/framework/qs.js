export default class QsDSK {
    static errors = {
        missing: "Die Qualitätsstufe konnte nicht ermittelt werden."
    }

    static flag = {
        scope: "world",
        qs: "letzteGabenQS",
        message: "letzteGabenMessageId"
    }

    static half(qs) {
        return Math.max(0, Math.round((Number(qs) || 0) / 2))
    }

    static fromTest(testData) {
        if (!testData) return 0
        const values = [testData.qualityStep, testData.QL, testData.result?.qualityStep, testData.result?.QL]
        for (const value of values) {
            const qs = Number(value)
            if (Number.isFinite(qs) && qs > 0) return Math.floor(qs)
        }
        return 0
    }

    static ermitteln({ actor, testDataObj = null, qs = 0 } = {}) {
        const direct = Number(qs)
        if (Number.isFinite(direct) && direct > 0) return Math.floor(direct)
        if (!actor && !testDataObj) return 0
        return this.fromTest(testDataObj)
    }

    static async clearStored(actor) {
        if (!actor) return
        const flag = this.flag
        if (actor.getFlag(flag.scope, flag.qs) !== undefined) await actor.unsetFlag(flag.scope, flag.qs)
        if (actor.getFlag(flag.scope, flag.message) !== undefined) await actor.unsetFlag(flag.scope, flag.message)
    }
}
