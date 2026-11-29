export default class LinkedItemDSK {
    static flag = "linkedItem"

    static idOf(effect) {
        return effect?.getFlag?.("dsk", this.flag) || effect?.flags?.dsk?.[this.flag] || ""
    }

    static async release(effect) {
        const id = this.idOf(effect)
        const actor = effect?.parent
        if (!id || !actor?.items?.get) return false
        const item = actor.items.get(id)
        if (!item) return false
        await item.delete()
        return true
    }
}
