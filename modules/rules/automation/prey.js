import WhiteSpearDSK from "./white-spear.js"

export default class PreyDSK {
    static flag = "prey"

    static bonus(data, spear, attackerUuid) {
        if (!spear || !data) return 0
        if (data.caster && attackerUuid && data.caster !== attackerUuid) return 0
        return Math.max(0, Math.floor(Number(data.bonus) || 0))
    }

    static read(actor) {
        const effect = [...(actor?.effects || [])].find(entry => !entry.disabled && (entry.getFlag?.("dsk", this.flag) || entry.flags?.dsk?.[this.flag]))
        const data = effect?.getFlag?.("dsk", this.flag) || effect?.flags?.dsk?.[this.flag]
        if (!data) return null
        return { bonus: Number(data.bonus) || 0, caster: data.caster || effect.getFlag?.("dsk", "casterUuid") || effect.flags?.dsk?.casterUuid || "" }
    }

    static modifier({ attacker, weapon, targets } = {}) {
        const spear = WhiteSpearDSK.read(attacker, weapon)
        let best = 0
        for (const token of targets || []) {
            best = Math.max(best, this.bonus(this.read(token?.actor), spear, attacker?.uuid))
        }
        if (!best) return null
        return { name: "Zielscheibe", value: best, selected: true }
    }
}
