import PeacefulAuraDSK from "./peaceful-aura.js"

export default class BladeDanceDSK {
    static flag = "bladeDance"

    static errors = {
        noSkill: "Ohne Willenskraft kann der Angriff gegen den Tanz der Klingen nicht gelingen.",
        stopped: "Die Willenskraftprobe gegen den Tanz der Klingen ist misslungen.",
        dancing: "Während des Tanzes der Klingen ist keine andere Probe möglich."
    }

    static penalty(qs) {
        const quality = Math.max(0, Math.floor(Number(qs) || 0))
        return { willpower: quality * 4, attack: quality, name: "Tanz der Klingen" }
    }

    static wearing(actor, giftName) {
        const named = effect => !effect?.disabled && effect.name === giftName
        for (const item of actor?.items || []) {
            if ([...(item.effects || [])].some(named)) return true
        }
        return [...(actor?.effects || [])].some(named)
    }

    static read(actor) {
        const effect = [...(actor?.effects || [])].find(entry => !entry.disabled && (entry.getFlag?.("dsk", this.flag) || entry.flags?.dsk?.[this.flag]))
        return effect?.getFlag?.("dsk", this.flag) || effect?.flags?.dsk?.[this.flag] || null
    }

    static blocks(actor) {
        return Boolean(this.read(actor))
    }

    static facing(targets) {
        let best = null
        for (const token of targets || []) {
            const data = this.read(token?.actor)
            if (!data) continue
            if (!best || Number(data.attack) > Number(best.attack)) best = data
        }
        return best
    }

    static async gate(actor) {
        if (!actor?.setupSkill) return null
        const dance = this.facing([...(globalThis.game?.user?.targets || [])])
        if (!dance) return null
        const passed = await PeacefulAuraDSK.resist(actor, dance, this.errors)
        if (!passed) return { abort: true }
        return {
            modifier: {
                name: dance.name || "Tanz der Klingen",
                value: -Math.max(0, Math.floor(Number(dance.attack) || 0)),
                selected: true
            }
        }
    }
}
