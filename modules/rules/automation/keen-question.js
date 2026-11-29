export default class KeenQuestionDSK {
    static flag = "keenQuestion"
    static group = "knowledge"

    static read(actor) {
        const effect = [...(actor?.effects || [])].find(entry => {
            if (entry.disabled) return false
            const value = Number(entry.getFlag?.("dsk", this.flag) ?? entry.flags?.dsk?.[this.flag])
            return value > 0
        })
        if (!effect) return 0
        return Math.max(0, Math.floor(Number(effect.getFlag?.("dsk", this.flag) ?? effect.flags?.dsk?.[this.flag]) || 0))
    }
}
