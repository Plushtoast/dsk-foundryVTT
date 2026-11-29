export default class SymbolDSK {
    static fallback = "systems/dsk/icons/categories/ahnengabe.webp"
    static local = {
        aphasma: "aphasma.webp",
        nurti: "nurti.webp",
        praios: "praios.webp",
        wanderer: "wanderer.webp",
        zerzal: "zerzal.webp"
    }

    static fold(value) {
        return String(value ?? "")
            .toLowerCase()
            .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
            .replace(/[^a-z]/g, "")
    }

    static of(gott) {
        let raw = String(gott || "Nurti").toLowerCase()
        const full = this.fold(raw)
        if ((full.includes("bruederausmittnacht") || full.includes("bruederausmitternacht")) && full.includes("havena"))
            raw = "die brüder aus mitternacht havena"
        else if ((full.includes("bruederausmittnacht") || full.includes("bruederausmitternacht")) && full.includes("xorlosch"))
            raw = "die brüder aus mitternacht xorlosch"
        else {
            const parenthetical = raw.match(/\(([^)]+)\)/)
            if (parenthetical) raw = parenthetical[1]
        }

        const clean = this.fold(raw)
        if (clean === "ahne" || clean === "vorfahre") return this.fallback
        if (this.local[clean]) return `systems/dsk/icons/categories/${this.local[clean]}`

        const key = Object.keys(this.local).sort((a, b) => b.length - a.length).find(entry => clean.includes(entry) || entry.includes(clean))
        return key ? `systems/dsk/icons/categories/${this.local[key]}` : this.fallback
    }
}
