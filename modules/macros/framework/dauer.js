export default class DauerDSK {
    static errors = {
        unknown: "Die Wirkungsdauer der Gabe konnte nicht gelesen werden."
    }

    static label = {
        instant: "dsk.DSKREGEX.instant",
        rounds: "dsk.DSKREGEX.combatRounds",
        minutes: "dsk.DSKREGEX.minutes",
        hours: "dsk.DSKREGEX.hours"
    }

    static fromItem(item, qs) {
        return this.parse(item?.system?.duration, qs)
    }

    static localized(key) {
        const value = globalThis.game?.i18n?.localize?.(key)
        if (!value || value === key) throw new Error(key)
        return value
    }

    static parse(raw, qs) {
        const text = String(raw || "").replace(/\s+/g, " ").trim()
        if (!text || new RegExp(this.localized(this.label.instant), "i").test(text)) return { text, duration: null }
        const quality = Math.floor(Number(qs) || 0)
        const multiplied = `^QS\\s*[x×*]\\s*(\\d+(?:[.,]\\d+)?)`
        const plain = `^QS`
        for (const [unit, key] of Object.entries(this.label)) {
            if (unit === "instant") continue
            const label = this.localized(key)
            const scaled = text.match(new RegExp(`${multiplied}${label}$`, "i"))
            if (scaled) return { text, duration: this.#amount(quality * Number(scaled[1].replace(",", ".")), unit) }
            if (new RegExp(`${plain}${label}$`, "i").test(text)) return { text, duration: this.#amount(quality, unit) }
        }
        return { text, duration: null, unknown: true }
    }

    static mentioned(effect) {
        const units = Object.entries(this.label)
            .filter(([unit]) => unit !== "instant")
            .map(([, key]) => this.localized(key))
            .join("|")
        const match = String(effect || "").match(new RegExp(`QS\\s*[x×*]\\s*\\d+(?:${units})`, "i"))
        return match ? match[0].replace(/\s+/g, " ").trim() : ""
    }

    static #amount(value, units) {
        return { value: Math.max(0, Math.round(Number(value) || 0)), units }
    }
}
