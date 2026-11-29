export default class HypnoticGazeDSK {
    static flag = "hypnoticGaze"

    static async releaseTarget(actor) {
        if (!actor?.effects) return false
        const ids = [...actor.effects].filter(effect => effect.getFlag("dsk", this.flag)).map(effect => effect.id)
        if (!ids.length) return false
        await actor.deleteEmbeddedDocuments("ActiveEffect", ids)
        return true
    }

    static async releaseCaster(actor) {
        if (!actor?.uuid) return false
        let released = false
        for (const token of canvas.tokens?.placeables || []) {
            if (await this.releaseMatching(token.actor, actor.uuid)) released = true
        }
        return released
    }

    static async releaseMatching(actor, casterUuid) {
        if (!actor?.effects) return false
        const ids = [...actor.effects].filter(effect => effect.getFlag("dsk", this.flag) === casterUuid).map(effect => effect.id)
        if (!ids.length) return false
        await actor.deleteEmbeddedDocuments("ActiveEffect", ids)
        return true
    }
}
