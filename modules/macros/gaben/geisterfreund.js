import GabeDSK from "../framework/gabe.js"
import MacroRender from "../framework/render.js"
import QsDSK from "../framework/qs.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "geisterfreund",
    name: "Geisterfreund",
    own: "isGeisterfreund",
    rolle: "Geneigt",
    dialog: "gaben/geisterfreund-stufe.hbs"
}

const errors = {
    notCreated: "Geisterfreund konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function stage(start, qs) {
    const base = Math.min(7, Math.max(1, Math.floor(Number(start) || 1)))
    return Math.min(7, base + Math.max(0, Math.floor(Number(qs) || 0)))
}

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const steps = ReichweiteDSK.steps(args.item?.system?.range)
    const { actors, far } = ZielDSK.gather({ caster, steps })
    if (!actors.length) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    const content = await MacroRender.render(keys.dialog, {})
    let last = null
    for (const ziel of actors) {
        const choice = await foundry.applications.api.DialogV2.input({
            window: { title: keys.name },
            content,
            ok: { label: "dsk.ok" }
        })
        if (!choice) return last
        const next = stage(choice.stufe, quality)
        last = await GabeDSK.anwenden({
            ...args,
            keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
            ziele: [ziel],
            ausserhalb: far,
            hinweis: `Stufe ${next}`,
            extra: { relationship: next }
        })
    }
    return last
}
