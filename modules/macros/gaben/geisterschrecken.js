import GabeDSK from "../framework/gabe.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "geisterschrecken",
    name: "Geisterschrecken",
    own: "isGeisterschrecken",
    rolle: "Verängstigt",
    status: "feared"
}

const errors = {
    notCreated: "Geisterschrecken konnte nicht angewendet werden."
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
        statuses: [keys.status],
        changes: quality => [{ key: "system.status.feared", type: "add", value: quality }]
    })
}
