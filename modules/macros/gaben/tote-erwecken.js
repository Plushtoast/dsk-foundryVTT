import EffektDSK from "../framework/effekt.js"
import GabeDSK from "../framework/gabe.js"
import GabenUiDSK from "../framework/gaben-ui.js"
import QsDSK from "../framework/qs.js"
import RaisedDeadDSK from "../../rules/automation/raised-dead.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "tote-erwecken",
    name: "Tote erwecken",
    rolle: "Diener"
}

const errors = {
    none: "Kein besiegtes Ziel ausgewählt.",
    notCreated: "Tote erwecken konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!TokenDSK.canControl(caster)) return notifications.warn(TokenDSK.errors.forbidden)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    if (quality <= 0) return null
    const fallen = []
    const standing = []
    for (const token of ZielDSK.tokens()) {
        if (!token.actor || token.actor.uuid === caster.uuid) continue
        const name = token.document?.name || token.name || TokenDSK.unknown
        if (RaisedDeadDSK.defeated(token.actor) || token.combatant?.defeated) fallen.push(token)
        else standing.push({ name })
    }
    const chosen = fallen.slice(0, RaisedDeadDSK.limit(quality))
    const overflow = fallen.slice(chosen.length).map(token => ({ name: token.document?.name || token.name || TokenDSK.unknown }))
    const raised = []
    const missed = []
    for (const token of chosen) {
        const actor = token.actor
        const name = token.document?.name || token.name || TokenDSK.unknown
        if (!actor.isOwner) {
            missed.push({ name })
            continue
        }
        await actor.removeCondition("dead", 1, false)
        const max = Number(actor.system?.stats?.LeP?.max) || 0
        if (max > 0) await actor.update({ "system.stats.LeP.value": max })
        if (token.combatant) await token.combatant.update({ defeated: false })
        raised.push({ name, rolle: keys.rolle })
    }
    if (!raised.length) return notifications.warn(missed.length ? TokenDSK.errors.forbidden : errors.none)
    const ahne = GabeDSK.ancestor(args.item)
    const beschreibung = String(args.item?.system?.effect || "").trim()
    const effect = await EffektDSK.apply({
        name: keys.name,
        ahne,
        beschreibung: await GabenUiDSK.effectBody({ beschreibung, hinweis: `AeP -${raised.length}`, dauerText: "" }),
        gabeZiel: "",
        qs: quality,
        ziel: caster,
        origin: args.item?.uuid,
        changes: [{ key: "system.stats.AeP.gearmodifier", type: "add", value: String(-raised.length) }],
        flags: EffektDSK.pack({ caster: caster.uuid })
    })
    if (!effect) return notifications.error(errors.notCreated)
    return GabenUiDSK.create({
        gabenName: keys.name,
        ahne,
        beschreibung,
        wirkender: TokenDSK.resolveName(caster),
        ziele: raised,
        misserfolge: [...standing, ...overflow, ...missed],
        hinweis: `${raised.length} Diener, AeP -${raised.length}`,
        angewendet: true,
        erfolgreich: true
    })
}
