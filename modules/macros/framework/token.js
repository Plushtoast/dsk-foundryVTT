export default class TokenDSK {
    static errors = {
        select: "Bitte wähle zuerst deinen Token aus.",
        forbidden: "Du besitzt keine ausreichenden Rechte für diesen Akteur.",
        missing: "Kein Token des Wirkenden gefunden.",
        scene: "Der Wirkende braucht einen Token auf der aktuellen Szene."
    }

    static unknown = "Unbekannt"

    static resolveName(actor) {
        if (!actor) return this.unknown
        const token = canvas.tokens?.placeables?.find(entry => entry.actor?.uuid === actor.uuid || entry.actor?.id === actor.id)
        return token?.document?.name || token?.name || actor.name || this.unknown
    }

    static find(actor, id = null, uuid = null) {
        if (!actor) return null
        if (id) {
            const byId = canvas.tokens?.placeables?.find(entry => entry.id === id)
            if (byId?.actor) return byId
        }
        if (uuid) {
            const byUuid = canvas.tokens?.placeables?.find(entry => entry.document?.uuid === uuid || entry.uuid === uuid)
            if (byUuid?.actor) return byUuid
        }
        const controlled = canvas.tokens?.controlled?.find(entry => entry.actor?.uuid === actor.uuid || entry.actor?.id === actor.id)
        if (controlled?.actor) return controlled
        const active = actor.getActiveTokens?.()?.[0]
        if (active?.actor) return active
        return canvas.tokens?.placeables?.find(entry => entry.actor?.uuid === actor.uuid || entry.actor?.id === actor.id) || null
    }

    static caster({ actor, testData } = {}) {
        if (actor) return actor
        const speaker = testData?.extra?.speaker || testData?.speaker
        if (speaker?.token) {
            const tokenActor = canvas.tokens?.get(speaker.token)?.actor
            if (tokenActor) return tokenActor
        }
        return canvas.tokens?.controlled?.[0]?.actor || game.user.character || null
    }

    static canControl(actor) {
        return Boolean(actor && (game.user.isGM || actor.isOwner))
    }
}
