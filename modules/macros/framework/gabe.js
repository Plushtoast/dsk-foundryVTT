import DauerDSK from "./dauer.js"
import EffektDSK from "./effekt.js"
import EffektEndeDSK from "./effekt-ende.js"
import GabenUiDSK from "./gaben-ui.js"
import QsDSK from "./qs.js"
import TokenDSK from "./token.js"
import WesenDSK from "./wesen.js"
import ZielDSK from "./ziel.js"

const { notifications } = ui

export default class GabeDSK {
    static ancestor(item) {
        return String(item?.system?.distribution || "").split("(")[0].trim()
    }

    static async anwenden({ actor, item, testData, qs, keys, changes = [], statuses = [], hinweis = "", ziele, extra, extraFor, ausserhalb = [] } = {}) {
        const caster = TokenDSK.caster({ actor, testData })
        if (!caster) return notifications.warn(TokenDSK.errors.select)
        if (!TokenDSK.canControl(caster)) return notifications.warn(TokenDSK.errors.forbidden)
        if (Array.isArray(ziele) && !ziele.length) return notifications.warn(ZielDSK.errors.none)

        const quality = QsDSK.ermitteln({ actor: caster, testDataObj: testData, qs })
        const casterName = TokenDSK.resolveName(caster)
        const beschreibung = String(item?.system?.effect || "").trim()
        const parsed = DauerDSK.fromItem(item, quality)
        if (quality <= 0) {
            await this.#card({ keys, casterName, beschreibung, dauerText: parsed.text, hinweis, erfolgreich: false, misserfolge: ausserhalb })
            await QsDSK.clearStored(caster)
            return null
        }
        if (parsed.unknown) notifications.warn(DauerDSK.errors.unknown)

        const targets = Array.isArray(ziele) ? ziele : [caster]
        const mismatched = targets.find(ziel => WesenDSK.mismatches(ziel, item))
        if (mismatched) WesenDSK.warnCategory(mismatched, item)
        const resolvedChanges = typeof changes === "function" ? changes(quality, caster) : changes
        const scope = EffektDSK.flag.scope
        if (keys.ende && keys.endeText) EffektEndeDSK.register(keys.ende, keys.name, keys.endeText)
        const body = await GabenUiDSK.effectBody({ beschreibung, hinweis, dauerText: parsed.text })
        const applied = []
        const missed = []
        for (const ziel of targets) {
            await EffektDSK.deleteWhere(ziel, effect => effect.getFlag(scope, keys.own) === true && effect.getFlag(scope, EffektDSK.flag.caster) === caster.uuid)
            const resolvedExtra = typeof extraFor === "function"
                ? extraFor(ziel, quality, caster)
                : (typeof extra === "function" ? extra(quality, caster) : extra)
            const effect = await EffektDSK.apply({
                name: keys.name,
                ahne: keys.ahne,
                beschreibung: body,
                gabeZiel: "",
                qs: quality,
                ziel,
                origin: item?.uuid,
                statuses,
                changes: resolvedChanges,
                duration: parsed.duration,
                flags: EffektDSK.pack({
                    own: keys.own,
                    ahne: keys.ahne,
                    caster: caster.uuid,
                    qs: quality,
                    description: beschreibung,
                    ende: keys.ende ? { id: keys.ende, name: keys.name, text: keys.endeText } : null,
                    extra: resolvedExtra
                })
            })
            if (effect?.getFlag(scope, keys.own)) applied.push(effect)
            else missed.push({ name: TokenDSK.resolveName(ziel) })
        }
        const ok = applied.length > 0
        await this.#card({
            keys,
            casterName,
            beschreibung,
            dauerText: parsed.text,
            hinweis,
            erfolgreich: ok,
            ziele: applied.map(effect => ({ name: TokenDSK.resolveName(effect.parent), rolle: keys.rolle || "Betroffener" })),
            misserfolge: [...ausserhalb, ...missed]
        })
        await QsDSK.clearStored(caster)
        if (!ok) notifications.error(keys.failure || EffektDSK.errors.failed)
        return applied[0] || null
    }

    static #card({ keys, casterName, beschreibung, dauerText, hinweis, erfolgreich, ziele = [], misserfolge = [] }) {
        return GabenUiDSK.create({
            gabenName: keys.name,
            ahne: keys.ahne,
            beschreibung,
            wirkender: casterName,
            ziele,
            misserfolge: erfolgreich ? misserfolge : (misserfolge.length ? misserfolge : [{ name: casterName }]),
            dauerText,
            hinweis,
            angewendet: true,
            erfolgreich
        })
    }
}
