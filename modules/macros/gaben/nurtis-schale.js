import EffektDSK from "../framework/effekt.js"
import GabeDSK from "../framework/gabe.js"
import GabenUiDSK from "../framework/gaben-ui.js"
import MacroRender from "../framework/render.js"
import NurtiBowlDSK from "../../rules/automation/nurti-bowl.js"
import QsDSK from "../framework/qs.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "nurtis-schale",
    name: "Nurtis Schale",
    rolle: "Geweiht",
    dialog: "gaben/nurtis-schale-wahl.hbs"
}

const errors = {
    notCreated: "Nurtis Schale konnte nicht angewendet werden.",
    empty: "Keine Ausrüstung gefunden, die als Schale geweiht werden kann."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!TokenDSK.canControl(caster)) return notifications.warn(TokenDSK.errors.forbidden)
    const bowls = [...caster.items].filter(item => item.type === "equipment")
    if (!bowls.length) return notifications.warn(errors.empty)
    const choice = await foundry.applications.api.DialogV2.input({
        window: { title: keys.name },
        content: await MacroRender.render(keys.dialog, { schalen: bowls.map(item => ({ id: item.id, name: item.name })) }),
        ok: { label: "dsk.ok" }
    })
    const bowl = caster.items.get(choice?.schale)
    if (!bowl) return
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    if (quality <= 0) return null
    await EffektDSK.deleteWhere(caster, effect => effect.name === keys.name)
    for (const item of caster.items) {
        const stale = [...item.effects].filter(effect => effect.name === keys.name)
        if (stale.length) await item.deleteEmbeddedDocuments("ActiveEffect", stale.map(effect => effect.id))
    }
    const ease = NurtiBowlDSK.ease(quality)
    const ahne = GabeDSK.ancestor(args.item)
    const beschreibung = String(args.item?.system?.effect || "").trim()
    const effect = await EffektDSK.apply({
        name: keys.name,
        ahne,
        beschreibung: await GabenUiDSK.effectBody({ beschreibung, hinweis: `${NurtiBowlDSK.skill} +${ease}`, dauerText: "" }),
        gabeZiel: "",
        qs: quality,
        ziel: bowl,
        origin: args.item?.uuid,
        changes: EffektDSK.buildChanges([NurtiBowlDSK.skill], "system.skillModifiers.FW", ease, quality),
        flags: EffektDSK.pack({ caster: caster.uuid })
    })
    if (!effect) return notifications.error(errors.notCreated)
    return GabenUiDSK.create({
        gabenName: keys.name,
        ahne,
        beschreibung,
        wirkender: TokenDSK.resolveName(caster),
        ziele: [{ name: bowl.name, rolle: keys.rolle }],
        hinweis: `${NurtiBowlDSK.skill} +${ease}`,
        angewendet: true,
        erfolgreich: true
    })
}
