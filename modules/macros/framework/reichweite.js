export default class ReichweiteDSK {
    static word = {
        self: "selbst",
        touch: "berührung",
        step: "schritt"
    }

    static compass(from, to) {
        const dx = Number(to?.x) - Number(from?.x)
        const dy = Number(to?.y) - Number(from?.y)
        if (!Number.isFinite(dx) || !Number.isFinite(dy) || (!dx && !dy)) return "hier"
        const index = Math.round(Math.atan2(dx, -dy) / (Math.PI / 4))
        return ["N", "NO", "O", "SO", "S", "SW", "W", "NW"][((index % 8) + 8) % 8]
    }

    static meters(text, qs) {
        const clean = String(text || "").toLowerCase()
        if (!clean.includes("meter")) return null
        const amount = clean.match(/(\d+)/)
        if (!amount) return null
        return Math.max(0, Math.floor(Number(qs) || 0)) * Number(amount[1])
    }

    static steps(text) {
        const clean = String(text || "").trim().toLowerCase()
        if (!clean || clean === this.word.self || clean === this.word.touch) return null
        if (!clean.includes(this.word.step)) return null
        const amount = clean.match(/(\d+)/)
        return amount ? Number(amount[1]) : null
    }

    static keep(distance, steps) {
        if (steps == null) return true
        if (distance == null) return true
        return Number(distance) <= Number(steps)
    }

    static between(origin, token) {
        const grid = globalThis.canvas?.grid
        const from = this.#point(origin)
        const to = this.#point(token)
        if (!grid?.measurePath || !from || !to) return null
        const measured = grid.measurePath([from, to])
        const distance = Number(measured?.distance)
        return Number.isFinite(distance) ? distance : null
    }

    static #point(token) {
        if (!token) return null
        if (Number.isFinite(token.center?.x) && Number.isFinite(token.center?.y)) return token.center
        if (Number.isFinite(token.x) && Number.isFinite(token.y)) return { x: token.x, y: token.y }
        return null
    }
}
