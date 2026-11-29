import GabeDSK from "../framework/gabe.js"
import QsDSK from "../framework/qs.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "wunden-lecken",
    name: "Wunden lecken",
    rolle: "Geleckt"
}

const errors = {
    notCreated: "Wunden lecken konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    const { actors, far } = ZielDSK.gather({ caster })
    const target = actors.find(actor => actor.uuid !== caster.uuid) || actors[0] || caster
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: [target],
        ausserhalb: far,
        hinweis: `1 LeP je Minute, höchstens ${Math.max(0, quality) * 4}`
    })
}
