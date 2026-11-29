export default class WhiteSpearDSK {
    static flag = "whiteSpear"
    static types = ["GhostType", "UndeadType"]

    static bonus(qs) {
        return Math.max(1, Math.floor((Number(qs) || 0) / 3))
    }

    static read(actor, weapon) {
        const item = actor?.items?.get?.(weapon?.id)
            || [...(actor?.items || [])].find(entry => entry.type === "meleeweapon" && entry.name === weapon?.name)
        const effect = [...(item?.effects || [])].find(entry => !entry.disabled && (entry.getFlag?.("dsk", this.flag) || entry.flags?.dsk?.[this.flag]))
        const data = effect?.getFlag?.("dsk", this.flag) || effect?.flags?.dsk?.[this.flag]
        if (!data) return null
        return { bonus: Number(data.bonus) || 0, caster: data.caster || effect.getFlag?.("dsk", "casterUuid") || effect.flags?.dsk?.casterUuid || "" }
    }

    static async hunted(actor) {
        if (!actor) return false
        const { default: CreatureType } = await import("./creature-type.js")
        if (!CreatureType.creatureData?.types) return false
        const species = actor.system?.details?.species
        if (typeof species !== "string") return false
        return CreatureType.detectCreatureType(actor).some(type => this.types.includes(type?.constructor?.name))
    }

    static adjust({ damage = 0, beforeCreature = 0, bonus = 0, hunted = false, zeroed = false } = {}) {
        let total = hunted && zeroed ? beforeCreature : damage
        if (bonus) total += bonus
        if (hunted) total *= 2
        return total
    }

    static async apply({ damage, beforeCreature, zeroed, weapon, attacker, defender }) {
        const data = this.read(attacker, weapon)
        if (!data) return { damage, note: "" }
        const bonus = data.caster && attacker?.uuid === data.caster ? Number(data.bonus) || 0 : 0
        const hunted = await this.hunted(defender)
        const total = this.adjust({ damage, beforeCreature, bonus, hunted, zeroed })
        const notes = []
        if (bonus) notes.push(`Weißer Speer +${bonus}`)
        if (hunted) notes.push("Weißer Speer ×2")
        return { damage: total, note: notes.join(", ") }
    }
}
