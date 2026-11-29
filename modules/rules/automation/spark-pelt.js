import RemoteActorDSK from "./remote-actor.js"

export default class SparkPeltDSK {
    static own = "isFunkenfell"
    static flag = "sparkPelt"

    static stored(actor) {
        const effect = [...(actor?.effects || [])].find(entry => {
            if (entry.disabled) return false
            const value = Number(entry.getFlag?.("dsk", this.flag) ?? entry.flags?.dsk?.[this.flag])
            return value > 0
        })
        if (!effect) return null
        const damage = Math.floor(Number(effect.getFlag?.("dsk", this.flag) ?? effect.flags?.dsk?.[this.flag]) || 0)
        return { effect, damage }
    }

    static async discharge(attacker, defender) {
        const spark = this.stored(defender)
        if (!spark || !attacker) return false
        await RemoteActorDSK.deleteEffect(spark.effect)
        if (spark.damage > 0) await attacker.applyDamage(spark.damage)
        return true
    }
}
