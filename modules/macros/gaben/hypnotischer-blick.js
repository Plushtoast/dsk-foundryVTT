import GabeDSK from "../framework/gabe.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "hypnotischer-blick",
    name: "Hypnotischer Blick",
    rolle: "Reglos",
    status: "rooted"
}

const errors = {
    notCreated: "Hypnotischer Blick konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const { actors, far } = ZielDSK.gather({ caster })
    const targets = actors.filter(actor => actor.uuid !== caster.uuid)
    if (!targets.length) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: targets,
        ausserhalb: far,
        statuses: [keys.status],
        changes: [{ key: "system.stats.gs.gearmodifier", type: "add", value: "-500" }]
    })
}
