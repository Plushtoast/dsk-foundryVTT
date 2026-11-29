import ChargedStrikeDSK from "../../rules/automation/charged-strike.js"
import GabeDSK from "../framework/gabe.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "blitzschlag",
    name: "Blitzschlag",
    own: "isBlitzschlag",
    rolle: "Aufgeladen"
}

const errors = {
    notCreated: "Blitzschlag konnte nicht angewendet werden.",
    blade: "Keine getragene Meisterklinge gefunden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const weapon = ChargedStrikeDSK.markedWeapon(caster)
    if (!weapon) return notifications.warn(errors.blade)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        extra: quality => ({ [ChargedStrikeDSK.flag]: { weapon, bonus: quality, name: keys.name } })
    })
}
