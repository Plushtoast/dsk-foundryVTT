export default class WesenDSK {
    static errors = {
        category: "Die Zielkategorie der Gabe passt nicht zum Wirker. Die Gabe wird trotzdem ausgeführt."
    }

    static awake = ["erwachte", "erwacht", "erwachter"]
    static living = ["lebewesen"]
    static livingType = ["character", "creature", "npc"]
    static type = {
        character: "character",
        npc: "npc",
        spirit: "spirit"
    }

    static isAlwaysErwacht(actor) {
        return Boolean(actor && (actor.type === this.type.character || actor.type === this.type.npc))
    }

    static species(actor) {
        return String(actor?.system?.details?.species?.value || actor?.system?.details?.species || "").toLowerCase()
    }

    static checkTarget(actor, gabeZiel = "erwachte") {
        if (!actor) return false
        const target = String(gabeZiel || "").trim().toLowerCase()
        if (!target) return true
        if (this.awake.includes(target) && this.isAlwaysErwacht(actor)) return true
        if (this.living.includes(target) && this.livingType.includes(String(actor.type || "").toLowerCase())) return true
        if (target === "geist" && String(actor.type || "").toLowerCase() === this.type.spirit) return true
        return this.species(actor).includes(target)
    }

    static mismatches(actor, item) {
        const raw = String(item?.system?.targetCategory || "").trim()
        if (!raw || !actor) return false
        const parts = raw.split(/[,;/]/).map(part => part.trim()).filter(Boolean)
        return !parts.some(part => this.checkTarget(actor, part))
    }

    static warnCategory(actor, item) {
        if (!this.mismatches(actor, item)) return false
        globalThis.ui?.notifications?.warn(this.errors.category)
        return true
    }
}
