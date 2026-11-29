import GabeDSK from "../framework/gabe.js"

const keys = {
    id: "klemmende-tur",
    name: "Klemmende Tür",
    rolle: "Verklemmt"
}

const errors = {
    notCreated: "Klemmende Tür konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated }
    })
}
