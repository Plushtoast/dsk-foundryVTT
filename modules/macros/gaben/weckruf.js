import GabeDSK from "../framework/gabe.js"
import MacroRender from "../framework/render.js"

const keys = {
    id: "weckruf",
    name: "Weckruf",
    rolle: "Lauernd",
    dialog: "gaben/weckruf-lage.hbs"
}

const errors = {
    notCreated: "Weckruf konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const choice = await foundry.applications.api.DialogV2.input({
        window: { title: keys.name },
        content: await MacroRender.render(keys.dialog, {}),
        ok: { label: "dsk.ok" }
    })
    const lage = String(choice?.lage || "").trim()
    if (!lage) return
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        hinweis: lage
    })
}
