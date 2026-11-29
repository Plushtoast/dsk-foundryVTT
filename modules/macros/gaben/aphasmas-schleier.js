import DauerDSK from "../framework/dauer.js"
import EffektDSK from "../framework/effekt.js"
import GabeDSK from "../framework/gabe.js"
import GabenUiDSK from "../framework/gaben-ui.js"
import MacroRender from "../framework/render.js"
import QsDSK from "../framework/qs.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "aphasmas-schleier",
    name: "Aphasmas Schleier",
    own: "isAphasmasSchleier",
    dialog: "gaben/schleier-wahl.hbs",
    gear: ["equipment", "armor"],
    skills: ["Umschmeicheln", "Körperbeherrschung"]
}

const errors = {
    notCreated: "Aphasmas Schleier konnte nicht angewendet werden.",
    empty: "Im Inventar liegt kein Schleier.",
    dance: "Die Erleichterung auf Körperbeherrschung gilt im Text nur beim Tanzen. Sie liegt auf dem Schleier, solange er getragen wird."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!TokenDSK.canControl(caster)) return notifications.warn(TokenDSK.errors.forbidden)
    const schleier = [...caster.items].filter(item => keys.gear.includes(item.type))
    if (!schleier.length) return notifications.warn(errors.empty)
    const choice = await foundry.applications.api.DialogV2.input({
        window: { title: keys.name },
        content: await MacroRender.render(keys.dialog, { schleier: schleier.map(item => ({ id: item.id, name: item.name })) }),
        ok: { label: "dsk.ok" }
    })
    const item = caster.items.get(choice?.schleier)
    if (!item) return

    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    const parsed = DauerDSK.fromItem(args.item, quality)
    if (quality <= 0) return null
    const scope = EffektDSK.flag.scope
    for (const gear of caster.items) {
        const stale = [...gear.effects].filter(effect => effect.getFlag(scope, keys.own) === true)
        if (stale.length) await gear.deleteEmbeddedDocuments("ActiveEffect", stale.map(effect => effect.id))
    }
    notifications.warn(errors.dance)
    const beschreibung = String(args.item?.system?.effect || "").trim()
    const ahne = GabeDSK.ancestor(args.item)
    const effect = await EffektDSK.apply({
        name: keys.name,
        ahne,
        beschreibung: await GabenUiDSK.effectBody({ beschreibung, hinweis: errors.dance, dauerText: parsed.text }),
        gabeZiel: "",
        qs: quality,
        ziel: item,
        origin: args.item?.uuid,
        changes: EffektDSK.buildChanges(keys.skills, "system.skillModifiers.FW", QsDSK.half(quality), quality),
        duration: parsed.duration,
        flags: EffektDSK.pack({
            own: keys.own,
            ahne,
            caster: caster.uuid,
            qs: quality,
            description: beschreibung
        })
    })
    if (!effect) return notifications.error(errors.notCreated)
    return GabenUiDSK.create({
        gabenName: keys.name,
        ahne,
        beschreibung,
        wirkender: TokenDSK.resolveName(caster),
        ziele: [{ name: item.name, rolle: "Schleier" }],
        dauerText: parsed.text,
        hinweis: errors.dance,
        angewendet: true,
        erfolgreich: true
    })
}
