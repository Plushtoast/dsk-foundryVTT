import EffektDSK from "../framework/effekt.js"
import GabeDSK from "../framework/gabe.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "aphasmas-tanz",
    name: "Aphasmas Tanz",
    own: "isAphasmasTanz",
    schleier: "isAphasmasSchleier",
    rolle: "Zuschauer",
    skills: ["Willenskraft", "Sinnesschärfe"]
}

const errors = {
    notCreated: "Aphasmas Tanz konnte nicht angewendet werden.",
    veil: "Aphasmas Tanz braucht einen getragenen Aphasmas Schleier."
}

export const id = keys.id
export const name = keys.name

function wornVeil(actor) {
    return [...(actor?.items || [])].some(item => item.system?.worn?.value && [...item.effects].some(effect => effect.getFlag("dsk", keys.schleier) === true))
}

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!wornVeil(caster)) return notifications.warn(errors.veil)
    const { actors } = ZielDSK.gather({ caster, steps: null })
    const audience = actors.filter(actor => actor.uuid !== caster.uuid && actor.id !== caster.id)
    if (!audience.length) return notifications.warn(ZielDSK.errors.none)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: audience,
        changes: quality => EffektDSK.buildChanges(keys.skills, "system.skillModifiers.FW", -(quality * 2), quality)
    })
}
