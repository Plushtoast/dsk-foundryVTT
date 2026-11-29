import CruelPlayDSK from "../../rules/automation/cruel-play.js"
import GabeDSK from "../framework/gabe.js"
import GabenUiDSK from "../framework/gaben-ui.js"
import QsDSK from "../framework/qs.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "grausames-spiel",
    name: "Grausames Spiel",
    rolle: "Verletzt"
}

const errors = {
    stronger: "Das Ziel hat nicht weniger Lebenspunkte als das Ahnenkind.",
    notCreated: "Grausames Spiel konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const steps = ReichweiteDSK.steps(args.item?.system?.range)
    const { actors, far } = ZielDSK.gather({ caster, steps })
    const target = actors.find(actor => actor.uuid !== caster.uuid)
    if (!target) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    if (quality <= 0) return null
    const targetLeP = Number(target.system?.stats?.LeP?.value) || 0
    const casterLeP = Number(caster.system?.stats?.LeP?.value) || 0
    if (!CruelPlayDSK.allowed(targetLeP, casterLeP)) return notifications.warn(errors.stronger)
    const roll = await new Roll(CruelPlayDSK.formula(quality)).evaluate()
    const { default: DiceDSK } = await import("../../dice/dice-dsk.js")
    await DiceDSK.showDiceSoNice(roll, game.settings.get("core", "messageMode"))
    const dealt = CruelPlayDSK.dealt(targetLeP, roll.total)
    if (dealt > 0) await target.applyDamage(dealt)
    const ahne = GabeDSK.ancestor(args.item)
    return GabenUiDSK.create({
        gabenName: keys.name,
        ahne,
        beschreibung: String(args.item?.system?.effect || "").trim(),
        wirkender: TokenDSK.resolveName(caster),
        ziele: [{ name: TokenDSK.resolveName(target), rolle: keys.rolle }],
        misserfolge: far,
        hinweis: `${dealt} Schadenspunkte`,
        angewendet: true,
        erfolgreich: true
    })
}
