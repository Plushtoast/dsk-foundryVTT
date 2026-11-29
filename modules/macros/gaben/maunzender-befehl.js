import GabeDSK from "../framework/gabe.js"
import MacroRender from "../framework/render.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "maunzender-befehl",
    name: "Maunzender Befehl",
    rolle: "Befohlen",
    dialog: "gaben/maunzender-befehl.hbs"
}

const errors = {
    notCreated: "Maunzender Befehl konnte nicht angewendet werden."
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
    const choice = await foundry.applications.api.DialogV2.input({
        window: { title: keys.name },
        content: await MacroRender.render(keys.dialog, {}),
        ok: { label: "dsk.ok" }
    })
    const handlung = String(choice?.handlung || "").trim()
    if (!handlung) return
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: [target],
        ausserhalb: far,
        hinweis: handlung
    })
}
