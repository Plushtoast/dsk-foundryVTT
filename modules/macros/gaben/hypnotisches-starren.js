import GabeDSK from "../framework/gabe.js"
import HypnoticGazeDSK from "../../rules/automation/hypnotic-gaze.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "hypnotisches-starren",
    name: "Hypnotisches Starren",
    rolle: "Gebannt",
    status: "rooted"
}

const errors = {
    notCreated: "Hypnotisches Starren konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const steps = ReichweiteDSK.steps(args.item?.system?.range)
    const { actors, far } = ZielDSK.gather({ caster, steps })
    const targets = actors.filter(actor => actor.uuid !== caster.uuid)
    if (!targets.length) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: targets,
        ausserhalb: far,
        statuses: [keys.status],
        extra: { [HypnoticGazeDSK.flag]: caster.uuid }
    })
}
