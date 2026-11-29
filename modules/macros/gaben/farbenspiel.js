import GabeDSK from "../framework/gabe.js"
import MacroRender from "../framework/render.js"
import SichtDSK from "../framework/sicht.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "farbenspiel",
    name: "Farbenspiel",
    ahne: "Aphasma",
    ende: "aphasmaFarbenspiel",
    endeText: "Die veränderte Färbung endet.",
    own: "isFarbenspiel",
    rolle: "Gefärbt",
    dialog: "gaben/farbenspiel-wahl.hbs",
    farbe: "#c4a574"
}

const errors = {
    notCreated: "Farbenspiel wurde nicht angelegt.",
    partial: "Foundry färbt das ganze Token. Eine Färbung nur in Teilen bleibt eine Ansage an den Spielleiter."
}

export const id = keys.id
export const name = keys.name

export async function run({ actor, item, testData, qs }) {
    const caster = TokenDSK.caster({ actor, testData })
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!TokenDSK.canControl(caster)) return notifications.warn(TokenDSK.errors.forbidden)
    const choice = await foundry.applications.api.DialogV2.input({
        window: { title: keys.name },
        content: await MacroRender.render(keys.dialog, { farbe: keys.farbe }),
        ok: { label: "dsk.ok" }
    })
    if (!choice?.farbe) return
    const teile = choice.umfang === "teile"
    if (teile) notifications.warn(errors.partial)
    return GabeDSK.anwenden({
        actor,
        item,
        testData,
        qs,
        keys: { ...keys, failure: errors.notCreated },
        changes: SichtDSK.tint(choice.farbe),
        hinweis: teile ? errors.partial : `Fellfärbung: ${choice.farbe}`
    })
}
