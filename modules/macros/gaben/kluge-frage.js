import GabeDSK from "../framework/gabe.js"
import KeenQuestionDSK from "../../rules/automation/keen-question.js"
import QsDSK from "../framework/qs.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "kluge-frage",
    name: "Kluge Frage",
    rolle: "Gefragt"
}

const errors = {
    notCreated: "Kluge Frage konnte nicht angewendet werden.",
    self: "Kluge Frage kann nicht auf das Nurtikind selbst gewirkt werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const steps = ReichweiteDSK.steps(args.item?.system?.range)
    const { actors, far } = ZielDSK.gather({ caster, steps })
    const targets = actors.filter(actor => actor.uuid !== caster.uuid)
    if (!targets.length) return notifications.warn(actors.length ? errors.self : (far.length ? ZielDSK.errors.range : ZielDSK.errors.none))
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: targets,
        ausserhalb: far,
        extra: quality => ({ [KeenQuestionDSK.flag]: QsDSK.half(quality) })
    })
}
