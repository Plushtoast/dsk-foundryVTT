import DSKUtility from "../../helpers/utility-dsk.js";
import DSKStatusEffects from "../active-effect/status_effects.js";
const { getProperty } = foundry.utils

class RepeatingEffectsHelper {
    static async updateCombatHook(combat, updateData, x, y) {
        if (!updateData.round && !updateData.turn)
            return

        if (combat.round != 0 && combat.turns && combat.active) {
            if (combat.previous.round < combat.current.round)
                await RepeatingEffectsHelper.startOfRound(combat)
        }
    }

    static async startOfRound(combat) {
        const activeGM = game.users.find(u => u.active && u.isGM)

        if (!(activeGM && game.user.id == activeGM.id)) return

        for (let turn of combat.turns) {
            if (!turn.defeated) {
                for (let x of turn.actor.effects) {
                    const statusesId = [...x.statuses][0]
                    if (statusesId == "bleeding") await this.applyBleeding(turn)
                    else if (statusesId == "burning") await this.applyBurning(turn, x)
                }

                await this.startOfRoundEffects(turn)
            }
        }
    }

    static async startOfRoundEffects(turn) {
        const regenerationAttributes = ["LeP", "AeP"]
        for (const attr of regenerationAttributes) {
            for (const ef of turn.actor.system.repeatingEffects.startOfRound[attr]) {
                if (getProperty(turn.actor.system.repeatingEffects, `disabled.${attr}`)) continue

                const damageRoll = await new Roll(ef.value).evaluate()
                const damage = await damageRoll.render()
                const type = _loc(damageRoll.total > 0 ? "dsk.CHATNOTIFICATION.regenerates" : "dsk.CHATNOTIFICATION.getsHurt")
                const applyDamage = `${turn.actor.name} ${type} ${_loc(attr)} ${damage}`
                await ChatMessage.create(DSKUtility.chatDataSetup(applyDamage))

                if (attr == "LeP") await turn.actor.applyDamage(damageRoll.total * -1)
                else await turn.actor.applyMana(damageRoll.total * -1)
            }
        }
    }

    static async applyBleeding(turn) {
        if (turn.actor.system.stats.LeP.value <= 0) return

        await ChatMessage.create(DSKUtility.chatDataSetup(_loc('dsk.CHATNOTIFICATION.bleeding', { actor: turn.actor.name })))
        await turn.actor.applyDamage(1)
    }

    static async applyBurning(turn, effect) {
        if (turn.actor.system.stats.LeP.value <= 0) return

        const step = Number(effect.getFlag("dsk", "value"))
        const protection = DSKStatusEffects.resistantToEffect(turn.actor, effect)
        const die = { 0: "1", 1: "1d3", 2: "1d6", 3: "2d6" }[step - protection] || "1"
        const damageRoll = await new Roll(die).evaluate()
        const damage = await damageRoll.render()

        await ChatMessage.create(DSKUtility.chatDataSetup(_loc(`dsk.CHATNOTIFICATION.burning.${step}`, { actor: turn.actor.name, damage })))
        await turn.actor.applyDamage(damageRoll.total)
    }
}

Hooks.on("updateCombat", RepeatingEffectsHelper.updateCombatHook)
