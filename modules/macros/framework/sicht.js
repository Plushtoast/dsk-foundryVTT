export default class SichtDSK {
    static mode = {
        tremor: "feelTremor",
        seeInvisible: "seeInvisibility"
    }

    static fallbackRange = 30

    static detection(mode, range) {
        const distance = Number(range)
        const value = Number.isFinite(distance) && distance > 0 ? distance : 0
        return [
            { key: `token.detectionModes.${mode}.enabled`, type: "override", value: true },
            { key: `token.detectionModes.${mode}.range`, type: "override", value }
        ]
    }

    static sightEnabled() {
        return [{ key: "token.sight.enabled", type: "override", value: true }]
    }

    static whiskers(qs) {
        const range = Number(qs) / 2
        return [
            ...this.detection(this.mode.tremor, range),
            ...this.detection(this.mode.seeInvisible, range),
            ...this.sightEnabled()
        ]
    }

    static invisibleView(range) {
        return [
            ...this.detection(this.mode.seeInvisible, range),
            ...this.sightEnabled()
        ]
    }

    static sightRange(token) {
        const range = Number(token?.document?.sight?.range ?? token?.sight?.range)
        return Number.isFinite(range) && range > 0 ? range : this.fallbackRange
    }

    static tint(color) {
        return [{ key: "token.texture.tint", type: "override", value: color || "#ffffff" }]
    }
}
