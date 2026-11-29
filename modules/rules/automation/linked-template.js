export default class LinkedTemplateDSK {
    static flag = "linkedTemplate"

    static read(effect) {
        return effect?.getFlag?.("dsk", this.flag) || effect?.flags?.dsk?.[this.flag] || null
    }

    static async release(effect) {
        const data = this.read(effect)
        if (!data?.id) return false
        const scene = game.scenes?.get(data.scene) || canvas.scene
        const template = scene?.templates?.get(data.id)
        if (!template) return false
        await template.delete()
        return true
    }
}
