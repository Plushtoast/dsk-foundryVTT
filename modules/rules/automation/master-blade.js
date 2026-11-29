export default class MasterBladeDSK {
    static flag = "masterBlade"
    static unnaturalTypes = ["GhostType", "SupernaturalType"]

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

    static async unnatural(actor) {
        if (!actor) return false
        const { default: CreatureType } = await import("./creature-type.js")
        if (!CreatureType.creatureData?.types) return false
        const species = actor.system?.details?.species
        if (typeof species !== "string") return false
        return CreatureType.detectCreatureType(actor).some(type => this.unnaturalTypes.includes(type?.constructor?.name))
    }

    static adjust({ damage = 0, beforeCreature = 0, bonus = 0, unnatural = false, zeroed = false } = {}) {
        let total = unnatural && zeroed ? beforeCreature : damage
        if (bonus) total += bonus
        if (unnatural) total *= 2
        return total
    }

    static async apply({ damage, beforeCreature, zeroed, weapon, attacker, defender }) {
        const data = this.read(attacker, weapon)
        if (!data) return { damage, note: "" }
        const bonus = data.caster && attacker?.uuid === data.caster ? Number(data.bonus) || 0 : 0
        const unnatural = await this.unnatural(defender)
        const total = this.adjust({ damage, beforeCreature, bonus, unnatural, zeroed })
        const notes = []
        if (bonus) notes.push(`Meisterklinge +${bonus}`)
        if (unnatural) notes.push("Meisterklinge ×2")
        return { damage: total, note: notes.join(", ") }
    }
}
