import GabeDSK from "../framework/gabe.js"
import ReichweiteDSK from "../framework/reichweite.js"
import SturzDSK from "../framework/sturz.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "auf-den-pfoten",
    name: "Auf den Pfoten",
    own: "isAufDenPfoten",
    rolle: "Landet"
}

const errors = {
    notCreated: "Auf den Pfoten konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const steps = ReichweiteDSK.steps(args.item?.system?.range)
    const { actors, far } = ZielDSK.gather({ caster, steps })
    if (!actors.length) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: actors,
        ausserhalb: far,
        changes: quality => [{ key: "system.fallingHeightReduction", type: "add", value: SturzDSK.reduction(quality) }]
    })
}
