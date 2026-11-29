import GabeDSK from "../framework/gabe.js"
import LinkedItemDSK from "../../rules/automation/linked-item.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "eisenkrallen",
    name: "Eisenkrallen",
    own: "isEisenkrallen",
    rolle: "Bewehrt",
    weapon: "Eisenkrallen",
    damage: "1d6+3",
    reach: "short"
}

const errors = {
    notCreated: "Eisenkrallen konnte nicht angewendet werden.",
    weapon: "Die Krallen konnten nicht angelegt werden."
}

export const id = keys.id
export const name = keys.name

async function clearPrevious(actor) {
    const scope = "dsk"
    for (const effect of [...actor.effects]) {
        if (effect.getFlag(scope, keys.own) !== true) continue
        await LinkedItemDSK.release(effect)
        await effect.delete()
    }
}

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!TokenDSK.canControl(caster)) return notifications.warn(TokenDSK.errors.forbidden)
    await clearPrevious(caster)
    const combat = game.i18n.localize("dsk.LocalizedIDs.wrestle")
    const [weapon] = await caster.createEmbeddedDocuments("Item", [{
        name: keys.weapon,
        type: "meleeweapon",
        img: "systems/dsk/icons/categories/meleeweapon.webp",
        system: {
            combatskill: combat,
            tp: keys.damage,
            rw: keys.reach,
            worn: { value: true, wearable: true, wrongGrip: false }
        }
    }])
    if (!weapon) return notifications.error(errors.weapon)
    const effect = await GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        extra: { [LinkedItemDSK.flag]: weapon.id }
    })
    if (!effect) {
        await weapon.delete()
        return null
    }
    return effect
}
