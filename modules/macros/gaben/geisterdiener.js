import GabeDSK from "../framework/gabe.js"

const keys = {
    id: "geisterdiener",
    name: "Geisterdiener",
    own: "isGeisterdiener",
    rolle: "Gerufen"
}

const errors = {
    notCreated: "Geisterdiener konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated }
    })
}
