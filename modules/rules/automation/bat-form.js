export default class BatFormDSK {
    static gift = "Fledermausleib"

    static errors = {
        blocked: "Als Fledermaus kann keine Ahnengabe gewirkt werden."
    }

    static blocks(actor, source) {
        if (source?.type !== "ahnengabe") return false
        return [...(actor?.effects || [])].some(effect => !effect.disabled && effect.name === this.gift)
    }
}
