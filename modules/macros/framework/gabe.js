import DauerDSK from "./dauer.js"
import EffektDSK from "./effekt.js"
import EffektEndeDSK from "./effekt-ende.js"
import GabenUiDSK from "./gaben-ui.js"
import QsDSK from "./qs.js"
import TokenDSK from "./token.js"
import WesenDSK from "./wesen.js"

const { notifications } = ui

export default class GabeDSK {
    static async anwenden({ actor, item, testData, qs, keys, changes = [], statuses = [], hinweis = "" } = {}) {
        const caster = TokenDSK.caster({ actor, testData })
        if (!caster) return notifications.warn(TokenDSK.errors.select)
        if (!TokenDSK.canControl(caster)) return notifications.warn(TokenDSK.errors.forbidden)

        const quality = QsDSK.ermitteln({ actor: caster, testDataObj: testData, qs })
        const casterName = TokenDSK.resolveName(caster)
        const beschreibung = String(item?.system?.effect || "").trim()
        const parsed = DauerDSK.fromItem(item, quality)
        if (quality <= 0) {
            await this.#card({ keys, casterName, beschreibung, dauerText: parsed.text, hinweis, erfolgreich: false })
            await QsDSK.clearStored(caster)
            return null
        }
        if (parsed.unknown) notifications.warn(DauerDSK.errors.unknown)

        WesenDSK.warnCategory(caster, item)
        const resolvedChanges = typeof changes === "function" ? changes(quality, caster) : changes
        const scope = EffektDSK.flag.scope
        if (keys.ende && keys.endeText) EffektEndeDSK.register(keys.ende, keys.name, keys.endeText)
        await EffektDSK.deleteWhere(caster, effect => effect.getFlag(scope, keys.own) === true && effect.getFlag(scope, EffektDSK.flag.caster) === caster.uuid)

        const effect = await EffektDSK.apply({
            name: keys.name,
            ahne: keys.ahne,
            beschreibung: await GabenUiDSK.effectBody({ beschreibung, hinweis, dauerText: parsed.text }),
            gabeZiel: "",
            qs: quality,
            ziel: caster,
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
                ende: keys.ende ? { id: keys.ende, name: keys.name, text: keys.endeText } : null
            })
        })
        const ok = Boolean(effect?.getFlag(scope, keys.own))
        await this.#card({
            keys,
            casterName,
            beschreibung,
            dauerText: parsed.text,
            hinweis,
            erfolgreich: ok,
            ziele: ok ? [{ name: casterName, rolle: keys.rolle || "Betroffener" }] : [],
            misserfolge: ok ? [] : [{ name: casterName }]
        })
        await QsDSK.clearStored(caster)
        if (!ok) notifications.error(keys.failure || EffektDSK.errors.failed)
        return effect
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
