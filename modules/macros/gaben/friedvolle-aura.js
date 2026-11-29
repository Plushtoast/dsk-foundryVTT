import GabeDSK from "../framework/gabe.js"
import PeacefulAuraDSK from "../../rules/automation/peaceful-aura.js"

const keys = {
    id: "friedvolle-aura",
    name: "Friedvolle Aura",
    own: PeacefulAuraDSK.own,
    rolle: "Geschützt"
}

const errors = {
    notCreated: "Friedvolle Aura konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        extra: quality => ({ [PeacefulAuraDSK.flag]: { ...PeacefulAuraDSK.penalty(quality), name: keys.name } })
    })
}
