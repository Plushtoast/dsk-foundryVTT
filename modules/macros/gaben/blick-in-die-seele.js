import GabeDSK from "../framework/gabe.js"
import MacroRender from "../framework/render.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "blick-in-die-seele",
    name: "Blick in die Seele",
    own: "isBlickInDieSeele",
    rolle: "Durchschaut",
    dialog: "gaben/seele-frage.hbs"
}

const errors = {
    notCreated: "Blick in die Seele konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const steps = ReichweiteDSK.steps(args.item?.system?.range)
    const { actors, far } = ZielDSK.gather({ caster, steps })
    if (!actors.length) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    const choice = await foundry.applications.api.DialogV2.input({
        window: { title: keys.name },
        content: await MacroRender.render(keys.dialog, {}),
        ok: { label: "dsk.ok" }
    })
    const trieb = String(choice?.trieb || "").trim()
    if (!trieb) return
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: actors,
        ausserhalb: far,
        hinweis: trieb
    })
}
