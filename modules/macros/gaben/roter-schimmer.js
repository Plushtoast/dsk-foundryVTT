import GabeDSK from "../framework/gabe.js"
import QsDSK from "../framework/qs.js"

const keys = {
    id: "roter-schimmer",
    name: "Roter Schimmer",
    rolle: "Licht"
}

const errors = {
    notCreated: "Roter Schimmer konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const quality = QsDSK.ermitteln({ actor: args.actor, testDataObj: args.testData, qs: args.qs })
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        hinweis: `Willenskraft ${-Math.max(0, quality) * 2}`
    })
}
