import GabeDSK from "../framework/gabe.js"
import QsDSK from "../framework/qs.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "ruf-der-mutter",
    name: "Ruf der Mutter",
    rolle: "Gerufen"
}

const errors = {
    notCreated: "Ruf der Mutter konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    const origin = TokenDSK.find(caster)
    const chosen = []
    const overflow = []
    for (const token of ZielDSK.tokens()) {
        if (!token.actor || token.actor.uuid === caster.uuid) continue
        if (chosen.length < Math.max(0, quality)) chosen.push(token)
        else overflow.push({ name: token.document?.name || token.name || TokenDSK.unknown })
    }
    if (!chosen.length) return notifications.warn(ZielDSK.errors.none)
    const from = origin?.center || origin
    const lines = chosen.map(token => {
        const to = token.center || token
        const distance = ReichweiteDSK.between(origin, token)
        const reach = distance == null ? "" : `${Math.round(distance)} Schritt, `
        return `${token.document?.name || token.name}: ${reach}${ReichweiteDSK.compass(from, to)}`
    })
    const meters = ReichweiteDSK.meters(args.item?.system?.range, quality)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: chosen.map(token => token.actor),
        ausserhalb: overflow,
        hinweis: [meters == null ? "" : `${meters} Meter`, ...lines].filter(Boolean).join(", ")
    })
}
