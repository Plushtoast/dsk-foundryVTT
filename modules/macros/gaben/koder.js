import GabeDSK from "../framework/gabe.js"
import MacroRender from "../framework/render.js"

const keys = {
    id: "koder",
    name: "Köder",
    rolle: "Lockvogel",
    dialog: "gaben/koeder-richtung.hbs",
    pace: "GS 3"
}

const errors = {
    notCreated: "Köder konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const choice = await foundry.applications.api.DialogV2.input({
        window: { title: keys.name },
        content: await MacroRender.render(keys.dialog, {}),
        ok: { label: "dsk.ok" }
    })
    const richtung = String(choice?.richtung || "").trim()
    if (!richtung) return
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        hinweis: `${keys.pace}, ${richtung}`
    })
}
