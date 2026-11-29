export default class NurtiBowlDSK {
    static gift = "Nurtis Schale"
    static skill = "Kochen"

    static errors = {
        missing: "Nurtis Schale wird für diese Gabe benötigt."
    }

    static ease(qs) {
        return Math.max(0, Math.round((Number(qs) || 0) / 2))
    }

    static present(actor) {
        const named = effect => !effect?.disabled && effect.name === this.gift
        for (const item of actor?.items || []) {
            if ([...(item.effects || [])].some(named)) return true
        }
        return [...(actor?.effects || [])].some(named)
    }
}
