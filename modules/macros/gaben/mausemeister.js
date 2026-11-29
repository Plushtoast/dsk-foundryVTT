import GabeDSK from "../framework/gabe.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "mausemeister",
    name: "Mäusemeister",
    rolle: "Verwandelt",
    tooLarge: ["big", "giant"]
}

const errors = {
    notCreated: "Mäusemeister konnte nicht angewendet werden.",
    size: "Nur eine Größenkategorie mittel oder kleiner kann zur Maus werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const steps = ReichweiteDSK.steps(args.item?.system?.range)
    const { actors, far } = ZielDSK.gather({ caster, steps })
    const targets = actors.filter(actor => {
        const size = actor.system?.details?.size || actor.system?.status?.size || ""
        return !keys.tooLarge.includes(size)
    })
    if (!actors.length) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    if (!targets.length) return notifications.warn(errors.size)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: targets,
        ausserhalb: far
    })
}
