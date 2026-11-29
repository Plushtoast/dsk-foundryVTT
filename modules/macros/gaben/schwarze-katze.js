import BlackCatDSK from "../../rules/automation/black-cat.js"
import GabeDSK from "../framework/gabe.js"
import GabenUiDSK from "../framework/gaben-ui.js"
import QsDSK from "../framework/qs.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "schwarze-katze",
    name: "Schwarze Katze",
    rolle: "Unglücklich"
}

const errors = {
    none: "Das Ziel hat keine Schicksalspunkte.",
    notCreated: "Schwarze Katze konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const steps = ReichweiteDSK.steps(args.item?.system?.range)
    const { actors, far } = ZielDSK.gather({ caster, steps })
    const target = actors.find(actor => actor.uuid !== caster.uuid) || actors[0]
    if (!target) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    if (quality <= 0) return null
    const taken = BlackCatDSK.taken(target.system?.stats?.schips?.value, quality)
    if (!taken) return notifications.warn(errors.none)
    if (!target.isOwner) return notifications.warn(TokenDSK.errors.forbidden)
    await target.update({ "system.stats.schips.value": Math.max(0, Number(target.system.stats.schips.value) - taken) })
    return GabenUiDSK.create({
        gabenName: keys.name,
        ahne: GabeDSK.ancestor(args.item),
        beschreibung: String(args.item?.system?.effect || "").trim(),
        wirkender: TokenDSK.resolveName(caster),
        ziele: [{ name: TokenDSK.resolveName(target), rolle: keys.rolle }],
        misserfolge: far,
        hinweis: `${taken} Schicksalspunkte`,
        angewendet: true,
        erfolgreich: true
    })
}
