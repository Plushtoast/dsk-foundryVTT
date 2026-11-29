import GabeDSK from "../framework/gabe.js"
import QsDSK from "../framework/qs.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "schnurren-der-mutter",
    name: "Schnurren der Mutter",
    rolle: "Heilend"
}

const errors = {
    notCreated: "Schnurren der Mutter konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    const { actors, far } = ZielDSK.gather({ caster })
    const chosen = actors.filter(actor => actor.uuid !== caster.uuid).slice(0, Math.max(0, quality))
    const overflow = actors.filter(actor => !chosen.includes(actor) && actor.uuid !== caster.uuid)
        .map(actor => ({ name: TokenDSK.resolveName(actor) }))
    if (!chosen.length) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: chosen,
        ausserhalb: [...far, ...overflow],
        hinweis: `1 LeP je 10 Minuten, höchstens ${Math.max(0, quality)}`
    })
}
