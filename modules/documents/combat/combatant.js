import DSKUtility from "../../helpers/utility-dsk.js";
const { getProperty } = foundry.utils

export class DSKCombatant extends Combatant {
    constructor(data, context) {
        if (!data.type) data.type = 'dsacombatant';
        super(data, context);
    }

    async recalcInitiative() {
        if (this.initiative) {
            const roll = await this.getFlag("dsk", "baseRoll") || 0
            const update = { "initiative": roll + this.actor.system.stats.ini.value }
            await this.update(update)
        }
    }

    get properInitiative() {
        return this.system.roundInitiative >= 0 ? this.system.roundInitiative : this.initiative;
    }
}

Hooks.on("preCreateCombatant", (data, options, user) => {
    const actor = DSKUtility.getSpeaker({ actor: data.actorId, scene: data.sceneId, token: data.token_id })
    if (getProperty(actor.system, "merchant.merchantType") == "loot") return false
})

Hooks.on("updateCombatant", (combatant, change, user) => {
    if (!DSKUtility.isActiveGM()) return

    if (change.initiative) {
        const baseRoll = combatant.getFlag("dsk", "baseRoll")
        if (!baseRoll) {
            const parts = `${change.initiative}`.split(".")
            const roll = Number(parts[0]) - Math.round(combatant.actor.system.stats.ini.value)
            combatant.setFlag("dsk", "baseRoll", roll)
        }
    } else if ("initiative" in change && change.initiative == null) {
        combatant.update({ [`flags.dsk.-=baseRoll`]: null })
    }
})
