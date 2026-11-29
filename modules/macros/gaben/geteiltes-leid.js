import GabeDSK from "../framework/gabe.js"
import ReichweiteDSK from "../framework/reichweite.js"
import SharedPainDSK from "../../rules/automation/shared-pain.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "geteiltes-leid",
    name: "Geteiltes Leid",
    own: SharedPainDSK.own,
    rolle: "Verbunden"
}

const errors = {
    notCreated: "Geteiltes Leid konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const steps = ReichweiteDSK.steps(args.item?.system?.range)
    const { actors, far } = ZielDSK.gather({ caster, steps })
    const target = actors.find(actor => actor.uuid !== caster.uuid)
    if (!target) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: [target, caster],
        ausserhalb: far,
        extraFor: ziel => ({
            [SharedPainDSK.flag]: {
                role: ziel.uuid === caster.uuid ? SharedPainDSK.bearer : SharedPainDSK.source,
                partner: ziel.uuid === caster.uuid ? target.uuid : caster.uuid
            }
        })
    })
}
