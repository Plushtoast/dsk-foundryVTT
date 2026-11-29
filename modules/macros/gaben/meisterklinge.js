import EffektDSK from "../framework/effekt.js"
import GabeDSK from "../framework/gabe.js"
import GabenUiDSK from "../framework/gaben-ui.js"
import MacroRender from "../framework/render.js"
import MasterBladeDSK from "../../rules/automation/master-blade.js"
import QsDSK from "../framework/qs.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "meisterklinge",
    name: "Meisterklinge",
    rolle: "Geweiht",
    dialog: "gaben/meisterklinge-wahl.hbs"
}

const errors = {
    notCreated: "Meisterklinge konnte nicht angewendet werden.",
    empty: "Keine getragene Nahkampfwaffe gefunden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!TokenDSK.canControl(caster)) return notifications.warn(TokenDSK.errors.forbidden)
    const blades = [...caster.items].filter(item => item.type === "meleeweapon" && item.system?.worn?.value !== false)
    if (!blades.length) return notifications.warn(errors.empty)
    const choice = await foundry.applications.api.DialogV2.input({
        window: { title: keys.name },
        content: await MacroRender.render(keys.dialog, { klingen: blades.map(item => ({ id: item.id, name: item.name })) }),
        ok: { label: "dsk.ok" }
    })
    const weapon = caster.items.get(choice?.klinge)
    if (!weapon) return
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    if (quality <= 0) return null
    for (const item of caster.items) {
        const stale = [...item.effects].filter(effect => effect.name === keys.name)
        if (stale.length) await item.deleteEmbeddedDocuments("ActiveEffect", stale.map(effect => effect.id))
    }
    const ahne = GabeDSK.ancestor(args.item)
    const beschreibung = String(args.item?.system?.effect || "").trim()
    const bonus = MasterBladeDSK.bonus(quality)
    const effect = await EffektDSK.apply({
        name: keys.name,
        ahne,
        beschreibung: await GabenUiDSK.effectBody({ beschreibung, hinweis: `+${bonus} TP`, dauerText: "" }),
        gabeZiel: "",
        qs: quality,
        ziel: weapon,
        origin: args.item?.uuid,
        flags: EffektDSK.pack({
            caster: caster.uuid,
            extra: { [MasterBladeDSK.flag]: { bonus } }
        })
    })
    if (!effect) return notifications.error(errors.notCreated)
    return GabenUiDSK.create({
        gabenName: keys.name,
        ahne,
        beschreibung,
        wirkender: TokenDSK.resolveName(caster),
        ziele: [{ name: weapon.name, rolle: keys.rolle }],
        hinweis: `+${bonus} TP`,
        angewendet: true,
        erfolgreich: true
    })
}
