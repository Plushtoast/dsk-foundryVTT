import GabeDSK from "../framework/gabe.js"
import QsDSK from "../framework/qs.js"
import ReichweiteDSK from "../framework/reichweite.js"

const keys = {
    id: "geisterruf",
    name: "Geisterruf",
    own: "isGeisterruf",
    rolle: "Gerufen"
}

const errors = {
    notCreated: "Geisterruf konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const quality = QsDSK.ermitteln({ actor: args.actor, testDataObj: args.testData, qs: args.qs })
    const reach = ReichweiteDSK.meters(args.item?.system?.range, quality)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        hinweis: reach == null ? "" : `${reach} Meter`
    })
}
