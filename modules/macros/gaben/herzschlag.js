import GabeDSK from "../framework/gabe.js"
import ReichweiteDSK from "../framework/reichweite.js"
import TokenDSK from "../framework/token.js"
import QsDSK from "../framework/qs.js"
import WesenDSK from "../framework/wesen.js"

const keys = {
    id: "herzschlag",
    name: "Herzschlag",
    rolle: "Lauschend"
}

const errors = {
    notCreated: "Herzschlag konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    const caster = TokenDSK.caster({ actor: args.actor, testData: args.testData })
    const origin = TokenDSK.find(caster)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    const reach = Math.max(0, quality) * 5
    const lines = []
    if (origin) {
        for (const token of canvas.tokens?.placeables || []) {
            if (!token.actor || token.actor.uuid === caster?.uuid) continue
            if (!WesenDSK.livingType.includes(token.actor.type)) continue
            const distance = ReichweiteDSK.between(origin, token)
            if (distance == null || distance > reach) continue
            const from = origin.center || origin
            const to = token.center || token
            lines.push(`${token.document?.name || token.name}: ${Math.round(distance)} Schritt, ${ReichweiteDSK.compass(from, to)}`)
        }
    }
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        hinweis: lines.join(", ")
    })
}
