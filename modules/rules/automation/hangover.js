export default class HangoverDSK {
    static name = "Schlimmer Kater"
    static flag = "hangover"
    static status = "inpain"

    static pending(qs) {
        const level = Math.max(0, Math.floor(Number(qs) || 0))
        return { pain: level, hours: level }
    }

    static read(actor) {
        const effect = [...(actor?.effects || [])].find(entry => {
            if (entry.disabled) return false
            const data = entry.getFlag?.("dsk", this.flag) ?? entry.flags?.dsk?.[this.flag]
            return Number(data?.pain) > 0
        })
        if (!effect) return null
        return effect.getFlag?.("dsk", this.flag) ?? effect.flags?.dsk?.[this.flag]
    }

    static async wake(actor) {
        const data = this.read(actor)
        if (!data || !actor?.effects) return false
        const stale = [...actor.effects].filter(entry => (entry.getFlag?.("dsk", this.flag) ?? entry.flags?.dsk?.[this.flag])?.pain)
        if (stale.length) await actor.deleteEmbeddedDocuments("ActiveEffect", stale.map(entry => entry.id))
        const { default: EffektDSK } = await import("../../macros/framework/effekt.js")
        await EffektDSK.apply({
            name: this.name,
            gabeZiel: "",
            ziel: actor,
            statuses: [this.status],
            changes: [{ key: "system.status.inpain", type: "add", value: String(data.pain) }],
            duration: { value: data.hours, units: "hours" }
        })
        return true
    }
}
