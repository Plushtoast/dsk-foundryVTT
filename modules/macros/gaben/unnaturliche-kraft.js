import GabeDSK from "../framework/gabe.js"

const keys = {
    id: "unnaturliche-kraft",
    name: "Unnatürliche Kraft",
    rolle: "Gestärkt"
}

const errors = {
    notCreated: "Unnatürliche Kraft konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        changes: quality => [{ key: "system.characteristics.kk.gearmodifier", type: "add", value: String(Math.max(0, quality)) }]
    })
}
