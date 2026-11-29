import GabeDSK from "../framework/gabe.js"
import QsDSK from "../framework/qs.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "strenge-mutter",
    name: "Strenge Mutter",
    rolle: "Befragt"
}

const errors = {
    notCreated: "Strenge Mutter konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const { actors, far } = ZielDSK.gather({ caster })
    const target = actors.find(actor => actor.uuid !== caster.uuid)
    if (!target) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    return GabeDSK.anwenden({
        ...args,
        qs: quality,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: [target],
        ausserhalb: far,
        hinweis: `${Math.max(0, quality)} Fragen`
    })
}
