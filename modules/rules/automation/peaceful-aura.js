export default class PeacefulAuraDSK {
    static own = "isFriedvolleAura"
    static flag = "peacefulAura"
    static errors = {
        noSkill: "Ohne Willenskraft kann der Angriff gegen die Friedvolle Aura nicht gelingen.",
        stopped: "Die Willenskraftprobe gegen die Friedvolle Aura ist misslungen."
    }

    static penalty(qs) {
        const quality = Math.max(0, Math.floor(Number(qs) || 0))
        return { willpower: quality * 4, attack: quality }
    }

    static read(actor) {
        const effect = [...(actor?.effects || [])].find(entry => !entry.disabled && (entry.getFlag?.("dsk", this.flag) || entry.flags?.dsk?.[this.flag]))
        return effect?.getFlag?.("dsk", this.flag) || effect?.flags?.dsk?.[this.flag] || null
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

    static async breakOffense(actor) {
        if (!actor?.effects) return
        const ids = [...actor.effects].filter(effect => effect.getFlag("dsk", this.own) === true).map(effect => effect.id)
        if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids)
    }

    static async gate(actor) {
        if (!actor?.setupSkill) return null
        const aura = this.facing([...(globalThis.game?.user?.targets || [])])
        if (!aura) return null
        const passed = await this.#resist(actor, aura)
        if (!passed) return { abort: true }
        return {
            modifier: {
                name: aura.name || "Friedvolle Aura",
                value: -Math.max(0, Math.floor(Number(aura.attack) || 0)),
                selected: true
            }
        }
    }

    static async #resist(actor, aura) {
        const { notifications } = ui
        const skill = actor.items?.find(item => item.type === "skill" && item.name === game.i18n.localize("dsk.LocalizedIDs.willpower"))
        if (!skill) {
            notifications.warn(this.errors.noSkill)
            return false
        }
        const setupData = await actor.setupSkill(skill, {
            subtitle: ` (${aura.name || "Friedvolle Aura"})`,
            situationalModifiers: [{
                name: aura.name || "Friedvolle Aura",
                value: -Math.max(0, Math.floor(Number(aura.willpower) || 0)),
                selected: true
            }]
        })
        if (!setupData?.testData) return false
        setupData.testData.opposable = false
        const rolled = await actor.basicTest(setupData)
        const passed = rolled?.result?.successLevel > 0
        if (!passed) notifications.warn(this.errors.stopped)
        return passed
    }
}
