import { veil } from "./aphasmas-schleier.js"
import BladeDanceDSK from "../../rules/automation/blade-dance.js"
import GabeDSK from "../framework/gabe.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "tanz-der-klingen",
    name: "Tanz der Klingen",
    rolle: "Tanzend"
}

const errors = {
    notCreated: "Tanz der Klingen konnte nicht angewendet werden.",
    veil: "Tanz der Klingen braucht Aphasmas Schleier."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!BladeDanceDSK.wearing(caster, veil)) return notifications.warn(errors.veil)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        extra: quality => ({ [BladeDanceDSK.flag]: BladeDanceDSK.penalty(quality) })
    })
}
