import GabeDSK from "../framework/gabe.js"
import HangoverDSK from "../../rules/automation/hangover.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "schlimmer-kater",
    name: HangoverDSK.name,
    rolle: "Verkatert"
}

const errors = {
    notCreated: "Schlimmer Kater konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const steps = ReichweiteDSK.steps(args.item?.system?.range)
    const { actors, far } = ZielDSK.gather({ caster, steps })
    const target = actors[0]
    if (!target) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: [target],
        ausserhalb: far,
        extra: quality => ({ [HangoverDSK.flag]: HangoverDSK.pending(quality) })
    })
}
