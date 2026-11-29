export default class CaressDSK {
    static gift = "Nurtis Schmeicheln"

    static async releaseTarget(actor) {
        if (!actor?.effects) return false
        const ids = [...actor.effects].filter(effect => effect.name === this.gift).map(effect => effect.id)
        if (!ids.length) return false
        await actor.deleteEmbeddedDocuments("ActiveEffect", ids)
        return true
    }
}
