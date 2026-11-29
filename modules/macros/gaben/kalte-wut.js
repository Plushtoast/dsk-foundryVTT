import GabeDSK from "../framework/gabe.js"

const keys = {
    id: "kalte-wut",
    name: "Kalte Wut",
    ahne: "Rondra",
    own: "isKalteWut",
    status: "bloodrush",
    rolle: "Betroffener",
    failure: "Kalte Wut konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    return GabeDSK.anwenden({ ...args, keys, statuses: [keys.status] })
}
