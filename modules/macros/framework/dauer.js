export default class DauerDSK {
    static errors = {
        unknown: "Die Wirkungsdauer der Gabe konnte nicht gelesen werden."
    }

    static fromItem(item, qs) {
        return this.parse(item?.system?.duration, qs)
    }

    static parse(raw, qs) {
        const text = String(raw || "").replace(/\s+/g, " ").trim()
        if (!text || /^sofort$/i.test(text)) return { text, duration: null }
        const quality = Math.floor(Number(qs) || 0)
        const multiplied = text.match(/^QS\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(Kampfrunden|Minuten|Stunden|KR)$/i)
        if (multiplied) return { text, duration: this.#units(quality * Number(multiplied[1].replace(",", ".")), multiplied[2]) }
        const plain = text.match(/^QS\s*(?:in\s+)?(Kampfrunden|Minuten|Stunden|KR)$/i)
        if (plain) return { text, duration: this.#units(quality, plain[1]) }
        return { text, duration: null, unknown: true }
    }

    static #units(value, unit) {
        const amount = Math.max(0, Math.round(Number(value) || 0))
        const name = String(unit || "").toLowerCase()
        if (name.startsWith("kampf") || name === "kr") return { value: amount, units: "rounds" }
        if (name.startsWith("stunde")) return { value: amount, units: "hours" }
        return { value: amount, units: "minutes" }
    }
}
