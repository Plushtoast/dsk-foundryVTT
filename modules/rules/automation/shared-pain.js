export default class SharedPainDSK {
    static own = "isGeteiltesLeid"
    static flag = "sharedPain"
    static source = "source"
    static bearer = "bearer"

    static halves(amount) {
        const total = Math.max(0, Math.floor(Number(amount) || 0))
        const self = Math.floor(total / 2)
        return { self, partner: total - self }
    }

    static link(actor) {
        const effect = [...(actor?.effects || [])].find(entry => {
            if (entry.disabled) return false
            const data = entry.getFlag?.("dsk", this.flag) || entry.flags?.dsk?.[this.flag]
            return data?.role === this.source && data.partner
        })
        return effect?.getFlag?.("dsk", this.flag) || effect?.flags?.dsk?.[this.flag] || null
    }

    static share(actor, amount) {
        const data = this.link(actor)
        if (!data) return null
        return { ...this.halves(amount), partner: data.partner }
    }
}
