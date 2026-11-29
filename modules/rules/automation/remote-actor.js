export default class RemoteActorDSK {
    static async damage(actor, amount) {
        const total = Number(amount) || 0
        if (!actor || total <= 0) return
        if (actor.isOwner) return actor.applyDamage(total, { shared: true })
        game.socket?.emit("system.dsk", { type: "applyActorDamage", payload: { uuid: actor.uuid, amount: total } })
    }

    static async deleteEffect(effect) {
        if (!effect) return
        if (effect.parent?.isOwner || game.user?.isGM) return effect.delete()
        game.socket?.emit("system.dsk", { type: "deleteActorEffect", payload: { uuid: effect.uuid } })
    }
}
