import GabeDSK from "../framework/gabe.js"
import ZielDSK from "../framework/ziel.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "nurtis-schmeicheln",
    name: "Nurtis Schmeicheln",
    rolle: "Streichelt"
}

const errors = {
    notCreated: "Nurtis Schmeicheln konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const { actors, far } = ZielDSK.gather({ caster })
    if (!actors.length) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: actors,
        ausserhalb: far
    })
}
