export default class ChargedStrikeDSK {
    static flag = "chargedStrike"
    static mark = "meisterklinge"

    static read(effect) {
        return effect?.getFlag?.("dsk", this.flag) || effect?.flags?.dsk?.[this.flag] || null
    }

    static same(left, right) {
        return String(left || "").trim().toLowerCase() === String(right || "").trim().toLowerCase()
    }

    static isBlade(effect) {
        if (!effect) return false
        if (String(effect.name || "").toLowerCase().includes(this.mark)) return true
        return Boolean(effect.getFlag?.("dsk", "isMeisterklinge") || effect.flags?.dsk?.isMeisterklinge)
    }

    static markedWeapon(actor) {
        for (const item of actor?.items || []) {
            if (item.system?.worn && item.system.worn.value === false) continue
            if ([...(item.effects || [])].some(effect => this.isBlade(effect))) return item.name || ""
        }
        for (const effect of actor?.effects || []) {
            if (!this.isBlade(effect)) continue
            const stored = this.read(effect)?.weapon || effect.getFlag?.("dsk", "klingenName") || effect.flags?.dsk?.klingenName
            if (stored) return String(stored)
            const label = String(effect.name || "")
            const tail = label.includes("-") ? label.split("-").slice(1).join("-").trim() : ""
            if (tail && !tail.toLowerCase().includes(this.mark)) return tail
        }
        return ""
    }

    static pending(actor, weaponName) {
        const effect = [...(actor?.effects || [])].find(entry => {
            if (entry.disabled) return false
            const data = this.read(entry)
            return data && this.same(data.weapon, weaponName)
        })
        if (!effect) return null
        const data = this.read(effect)
        const bonus = Math.max(0, Math.round(Number(data.bonus) || 0))
        if (!bonus) return null
        return { effect, bonus, name: data.name || effect.name || "" }
    }

    static async consume(actor, weaponName) {
        const hit = this.pending(actor, weaponName)
        if (!hit) return null
        if (hit.effect.delete) await hit.effect.delete()
        else if (actor?.deleteEmbeddedDocuments && hit.effect.id) await actor.deleteEmbeddedDocuments("ActiveEffect", [hit.effect.id])
        return { bonus: hit.bonus, name: hit.name }
    }
}
