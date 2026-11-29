import SymbolDSK from "./symbol.js"
import WesenDSK from "./wesen.js"

const { deepClone } = foundry.utils

export default class EffektDSK {
    static errors = {
        noActor: "DSK Effekt.apply: kein Zielakteur.",
        rejected: "DSK Effekt.apply: Zielkategorie nicht erlaubt.",
        failed: "DSK Effekt.apply: Effekt konnte nicht erstellt werden."
    }

    static flag = {
        scope: "dsk",
        caster: "casterUuid",
        ende: "wirkungsende",
        endeId: "sfName",
        endeName: "basisEffektName",
        endeText: "beschreibungFuerEnde"
    }

    static modeType = ["custom", "multiply", "add", "downgrade", "upgrade", "override"]

    static pack({ caster, ende, extra } = {}) {
        const flag = this.flag
        const data = { ...extra }
        if (caster !== undefined) data[flag.caster] = caster
        if (ende) {
            data[flag.ende] = {
                [flag.endeId]: ende.id,
                [flag.endeName]: ende.name,
                [flag.endeText]: ende.text
            }
        }
        return { [flag.scope]: data }
    }

    static same(effect, name, caster) {
        if (!effect || effect.name !== name) return false
        if (caster === undefined) return true
        return this.casterOf(effect) === caster
    }

    static casterOf(effect) {
        return effect?.getFlag?.(this.flag.scope, this.flag.caster) || effect?.flags?.dsk?.[this.flag.caster] || ""
    }

    static parseWert(formel, qs) {
        if (formel == null || formel === "") return 0
        if (typeof formel === "number") return formel
        const expr = String(formel).replace(/qs/gi, `(${Number(qs) || 0})`)
        if (!/^[\d+\-*/().\s]+$/.test(expr)) return 0
        try {
            return Number(Function(`"use strict"; return (${expr})`)()) || 0
        } catch {
            return 0
        }
    }

    static buildChanges(targets = [], key = "system.skillModifiers.FP", formel = "qs", qs = 1) {
        const list = Array.isArray(targets) ? targets : [targets]
        const wert = this.parseWert(formel, qs)
        if (key.startsWith("system.skillModifiers.")) {
            const prefix = wert >= 0 ? "+" : "-"
            return list.map(name => ({ key, type: "custom", value: `${name} ${prefix}${Math.abs(wert)}` }))
        }
        return list.map(targetKey => ({
            key: String(targetKey || "").includes("system.") ? targetKey : key,
            type: "add",
            value: wert
        }))
    }

    static normalizeChange(change) {
        if (!change) return null
        if (change.type) return { key: change.key, type: change.type, value: change.value }
        return { key: change.key, type: this.modeType[Number(change.mode)] ?? "add", value: change.value }
    }

    static timed({ rounds, minutes } = {}) {
        if (rounds) return { value: rounds, units: "rounds" }
        return { value: minutes, units: "minutes" }
    }

    static async deleteWhere(actor, predicate) {
        if (!actor) return
        const ids = actor.effects.filter(predicate).map(effect => effect.id)
        if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids)
    }

    static async apply(config = {}) {
        const {
            name = "Unbenannte Gabe",
            ahne = "",
            beschreibung = "",
            gabeZiel = "erwachte",
            qs = 1,
            formel = "qs",
            skills = [],
            key = "system.skillModifiers.FP",
            ziel = null,
            flags = null,
            statuses = [],
            duration = null,
            start = null,
            origin = null,
            changes: direkteChanges = null,
            showIcon = null,
            disabled = false,
            transfer = false
        } = config

        const host = ziel?.documentName === "Actor" || ziel?.documentName === "Item" ? ziel : (ziel?.actor || ziel)
        if (!host?.createEmbeddedDocuments) {
            console.warn(this.errors.noActor, { name })
            return null
        }
        if (!WesenDSK.checkTarget(host, gabeZiel)) {
            console.warn(this.errors.rejected, { name, actor: host.name, gabeZiel })
            return null
        }

        const changes = (Array.isArray(direkteChanges) ? direkteChanges : this.buildChanges(skills, key, formel, qs))
            .map(change => this.normalizeChange(change))
            .filter(Boolean)
        const effectData = {
            name,
            img: SymbolDSK.of(ahne || name),
            description: beschreibung,
            disabled: Boolean(disabled),
            transfer: Boolean(transfer),
            showIcon: showIcon ?? (duration ? 1 : 2),
            statuses: [...new Set((Array.isArray(statuses) ? statuses : [statuses]).map(status => String(status || "").trim()).filter(Boolean))],
            system: { changes },
            flags: deepClone(flags || {})
        }
        if (duration) effectData.duration = deepClone(duration)
        if (start) effectData.start = deepClone(start)
        if (origin) effectData.origin = origin

        try {
            const created = await host.createEmbeddedDocuments("ActiveEffect", [effectData])
            return created?.[0] || null
        } catch (error) {
            console.error(this.errors.failed, { name, error })
            return null
        }
    }
}
