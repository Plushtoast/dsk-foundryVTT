import GabeDSK from "../framework/gabe.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "trostende-mutter",
    name: "Tröstende Mutter",
    rolle: "Getröstet"
}

const errors = {
    notCreated: "Tröstende Mutter konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const { actors, far } = ZielDSK.gather({ caster })
    const targets = actors.length ? actors : [caster]
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: targets,
        ausserhalb: far,
        changes: quality => [{ key: "system.status.inpain", type: "add", value: String(-Math.max(0, quality)) }]
    })
}
