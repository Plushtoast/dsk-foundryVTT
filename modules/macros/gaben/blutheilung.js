import BloodHealDSK from "../../rules/automation/blood-heal.js"
import GabeDSK from "../framework/gabe.js"
import GabenUiDSK from "../framework/gaben-ui.js"
import QsDSK from "../framework/qs.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "blutheilung",
    name: "Blutheilung",
    rolle: "Geheilt"
}

const errors = {
    notCreated: "Blutheilung konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!TokenDSK.canControl(caster)) return notifications.warn(TokenDSK.errors.forbidden)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    if (quality <= 0) return null
    const roll = await new Roll(BloodHealDSK.formula(quality)).evaluate()
    const { default: DiceDSK } = await import("../../dice/dice-dsk.js")
    await DiceDSK.showDiceSoNice(roll, game.settings.get("core", "messageMode"))
    const current = Number(caster.system?.stats?.LeP?.value) || 0
    const max = Number(caster.system?.stats?.LeP?.max) || 0
    const gained = BloodHealDSK.gained(current, max, roll.total)
    if (gained > 0) await caster.update({ "system.stats.LeP.value": current + gained })
    return GabenUiDSK.create({
        gabenName: keys.name,
        ahne: GabeDSK.ancestor(args.item),
        beschreibung: String(args.item?.system?.effect || "").trim(),
        wirkender: TokenDSK.resolveName(caster),
        ziele: [{ name: TokenDSK.resolveName(caster), rolle: keys.rolle }],
        hinweis: `${gained} LeP`,
        angewendet: true,
        erfolgreich: true
    })
}
