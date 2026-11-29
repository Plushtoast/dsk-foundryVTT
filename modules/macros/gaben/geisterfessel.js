import GabeDSK from "../framework/gabe.js"
import GlyphZoneDSK from "../../rules/automation/glyph-zone.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "geisterfessel",
    name: "Geisterfessel",
    own: "isGeisterfessel",
    rolle: "Gefesselt"
}

const errors = {
    notCreated: "Geisterfessel konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    const token = TokenDSK.find(caster)
    if (!token) return notifications.warn(TokenDSK.errors.missing)
    const zone = await GlyphZoneDSK.choose(token, keys.name)
    if (!zone) return null
    const effect = await GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        extra: zone
    })
    if (!effect) await canvas.scene?.templates?.get(zone.linkedTemplate?.id)?.delete()
    return effect
}
