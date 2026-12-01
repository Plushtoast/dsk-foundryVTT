import DSKChatListeners from "../../applications/sidebar/chat_listeners.js";
import DSK from "../../config/config-dsk.js";
import { collapseTokenEffects } from "./token-effect-collapse.js";
const { duplicate, getProperty } = foundry.utils

export default class DSKStatusEffects{
    static collapseTokenEffects(effects = [], actor) {
        const catalog = globalThis.CONFIG?.statusEffects;
        const views = collapseTokenEffects(effects, actor, catalog);
        if (typeof globalThis._loc !== "function") return views;
        return views.map((view) => ({ ...view, name: view.name ? _loc(view.name) : view.name }));
    }

    static bindButtons(html) {
        html.find('.chat-condition').each(function(i, cond) {
            cond.setAttribute("draggable", true);
            cond.addEventListener("dragstart", ev => {
                const dataTransfer = {
                    data: {
                        type: "condition",
                        payload: {
                            id: $(ev.currentTarget).attr("data-id")
                        }
                    }
                }
                ev.dataTransfer.setData("text/plain", JSON.stringify(dataTransfer));
            });
        })
        html.on('click', '.chat-condition', ev => DSKChatListeners.postStatus($(ev.currentTarget).attr("data-id")))
    }

    static createCustomEffect(owner, description = "", name) {
        name = name || _loc("dsk.CONDITION.custom")
        if (description == "") description = name

        owner.addCondition({
            name,
            img: "icons/svg/aura.svg",
            origin: owner.uuid,
            flags: {
                dsk: {
                    value: null,
                    description,
                }
            }
        })
    }

    static async addCondition(target, effect, value = 1, absolute = false, auto = true) {
        if (!target.isOwner) return "Not owned"
        if (target.compendium) return "Can not add in compendium"
        if (absolute && value < 1) return this.removeCondition(target, effect, value, auto, absolute)
        if (typeof(effect) === "string") effect = duplicate(CONFIG.statusEffects[effect])
        if (!effect) return "No Effect Found"

        let existing = this.hasCondition(target, effect.id)

        if (existing && existing.flags.dsk.value == null)
            return existing
        else if (existing)
            return await DSKStatusEffects.updateEffect(target, existing, value, absolute, auto, effect)

        return await DSKStatusEffects.createEffect(target, effect, value, auto)
    }

    static async createEffect(actor, effect, value, auto) {
        const immune = this.immuneToEffect(actor, effect)
        if (immune) return immune

        effect.name = _loc(effect.name);
        if (auto) {
            effect.flags.dsk.auto = Math.min(effect.flags.dsk.max, value);
            effect.flags.dsk.manual = 0
        } else {
            effect.flags.dsk.manual = Math.min(effect.flags.dsk.max, value);
            effect.flags.dsk.auto = 0
        }

        effect.flags.dsk.value = Math.min(4, effect.flags.dsk.manual + effect.flags.dsk.auto)

        if(effect.id)
            effect.statuses = [effect.id] 

        if (effect.id == "dead")
            effect["flags.core.overlay"] = true;

        DSKStatusEffects.migrateEffectChanges(effect);

        let result = await actor.createEmbeddedDocuments("ActiveEffect", [duplicate(effect)])
        delete effect.id
        return result
    }

    static async removeCondition(target, effect, value = 1, auto = true, absolute = false) {
        if (!target.isOwner) return "Not owned"
        if (typeof(effect) === "string") effect = duplicate(CONFIG.statusEffects[effect])
        if (!effect) return "No Effect Found"

        let existing = this.hasCondition(target, effect.id)

        if (existing && existing.flags.dsk.value == null) {
            if (target.token) target = target.token.actor
            const res = await target.deleteEmbeddedDocuments("ActiveEffect", [existing.id])
                //Hooks.call("deleteActorActiveEffect", target, existing)
            return res
        } else if (existing)
            return await DSKStatusEffects.removeEffect(target, existing, value, absolute, auto)
    }

    static migrateEffectChanges(effect) {
        if (!effect.changes) return;
        effect.system ??= {};
        effect.system.changes = effect.changes.map(change => ({ ...change, type: change.type ?? DSKStatusEffects.modeToType(change.mode) }));
        delete effect.changes;
    }

    static modeToType(mode) {
        return ["custom", "multiply", "add", "downgrade", "upgrade", "override"][Number(mode)] ?? mode;
    }

    static async removeEffect(actor, existing, value, absolute, autoMode) {
        const auto = autoMode ? (absolute ? value : Math.max(0, existing.flags.dsk.auto - value)) : existing.flags.dsk.auto
        const manual = autoMode ? existing.flags.dsk.manual : (absolute ? value : existing.flags.dsk.manual - value)
        const update = {
            flags: {
                dsk: {
                    auto,
                    manual,
                    value: Math.max(0, Math.min(existing.flags.dsk.max, manual + auto))
                }
            }
        }
        if (update.flags.dsk.auto < 1 && update.flags.dsk.manual == 0)
            return await actor.deleteEmbeddedDocuments("ActiveEffect", [existing.id])
        else
            return await existing.update(update)
    }

    static async updateEffect(actor, existing, value, absolute, auto, newEffect = undefined) {
        const immune = this.immuneToEffect(actor, existing, true)
        if (immune) return immune
        let delta, newValue
        let update
        if (auto) {
            newValue = Math.min(existing.flags.dsk.max, absolute ? value : existing.flags.dsk.auto + value)
            delta = newValue - existing.flags.dsk.auto
            update = { flags: { dsk: { auto: newValue, manual: existing.flags.dsk.manual } } }
        } else {
            newValue = absolute ? value : existing.flags.dsk.manual + value
            delta = newValue - existing.flags.dsk.manual
            update = { flags: { dsk: { manual: newValue, auto: existing.flags.dsk.auto } } }
        }

        if (delta == 0)
            return existing

        update.flags.dsk.value = Math.max(0, Math.min(existing.flags.dsk.max, update.flags.dsk.manual + update.flags.dsk.auto))
        if (newEffect.duration) {
            update.duration = newEffect.duration
            update.start = { time: game.time.worldTime }
        }

        await existing.update(update)
        return existing
    }

    static immuneToEffect(target, effect, silent = true) {
        //TODO add this to effect dropdown
        const immunities = getProperty(target, "system.immunities") || []
        if (immunities.includes(effect.id)) {
            const msg = _loc("dsk.DSKError.immuneTo", { name: target.name, condition: _loc(`dsk.CONDITION.${effect.id}`) })
            if (ui.notifications && !silent) ui.notifications.warn(msg)
            return msg
        }
        return false
    }

    static resistantToEffect(target, effect) {
        const effectId = [...effect.statuses][0]
        if (!effectId) return 0

        const resistances = getProperty(target, "system.resistances.effects") || []
        return resistances.reduce((res, val) => {
            if (val.target == effectId) res += Number(val.value)
            return res
        }, 0)
    }

    static hasCondition(target, conditionKey) {
        if (target != undefined && conditionKey) {
            if (!target.effects) return false

            return target.effects.find(i => i.statuses.has(conditionKey))
        }
        return false
    }

    static prepareActiveEffects(target, data = {}) {
        let systemConditions = duplicate(Object.values(CONFIG.statusEffects)) //.filter(x => x.flags.dsk.editable)
        let appliedSystemConditions = []
        data.conditions = []
        data.transferedConditions = []
        
        let appliedConditions
        if(target.documentName == "Item") {
            appliedConditions = target.effects ? Array.from(target.effects) : []
        } else {
            appliedConditions = Array.from(target.allApplicableEffects())

            if(!game.user.isGM)
                appliedConditions = appliedConditions.filter(e => { return !e.getFlag("dsk", "hidePlayers") })
        }

        for (let cnd of appliedConditions) {
            let condition = cnd.toObject()
            condition.boolean = cnd.getFlag("dsk", "value") == null
            const statusesId = cnd.statuses ? [...cnd.statuses][0] : null
            if (statusesId) {
                condition.value = cnd.getFlag("dsk", "value")
                condition.editable = cnd.getFlag("dsk", "editable") || cnd.getFlag("dsk", "max") != null
                condition.descriptor = statusesId
                condition.manual = cnd.getFlag("dsk", "manual") || 0
                appliedSystemConditions.push(statusesId)
            }
            DSKStatusEffects.enrichSheetEffect(condition, cnd)
            if(target.documentName == "Item") {
                data.conditions.push(condition)
            } else if (cnd.parent?.documentName != "Item" && !cnd.notApplicable)
                data.conditions.push(condition)
            else if (!cnd.notApplicable) {
                condition.uuid = cnd.uuid
                condition.parent = {
                    uuid: cnd.parent?.uuid,
                    name: cnd.parent?.name,
                    id: cnd.parent?.id
                }
                data.transferedConditions.push(condition)
            }
        }
        data.manualConditions = systemConditions.filter(x => !appliedSystemConditions.includes(x.id))

        const cumulativeConditions = []
        for(let key of Object.keys(target.system?.status || {})) {
          if(target.system.status[key]){
            const ef = DSK.statusEffects.find(x => x.id == key)
            cumulativeConditions.push({
                img: ef.img,
                id: key,
                name: _loc(ef.name),
                value: target.system.status[key]
            })
          }
        }
        data.cumulativeConditions = cumulativeConditions
        return data
    }

    static enrichSheetEffect(effectData, sourceEffect) {
        effectData.pips = []

        const duration = sourceEffect.duration
        if (duration && typeof duration.value === "number" && Number.isFinite(duration.remaining) && duration.remaining > 0 && duration.label) {
            effectData.pips.push({
                content: `<i class="fas fa-clock"></i> ${DSKStatusEffects.#escapePip(duration.label)}`
            })
        }

        for (const status of sourceEffect.statuses || []) {
            const systemEffect = CONFIG.statusEffects?.[status]
            if (!systemEffect) continue
            effectData.pips.push({
                category: "effect",
                id: status,
                content: DSKStatusEffects.#escapePip(_loc(systemEffect.name))
            })
        }
    }

    static #escapePip(value) {
        return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
    }

    static calculateRollModifier(effectId, actor, item, options = {}) {
        if (item.type == "regenerate") return 0

        return -1 * (actor.system?.status?.[effectId] || 0)
    }

    static ModifierIsSelected(item, options = {}, actor) {
        return options.mode != "damage"
    }

    static getRollModifiers(actor, item, options = {}) {
        const source = _loc('dsk.status') + "/" + _loc('dsk.condition')
        const actorEffects = []
        const status = actor.system?.status || {}
        for(let key of Object.keys(status)){
            if(status[key]){
                const effectClass = game.dsk.config.statusEffectClasses[key] || DSKStatusEffects
                actorEffects.push({
                    name: _loc(`dsk.CONDITION.${key}`),
                    value: effectClass.calculateRollModifier(key, actor, item, options),
                    selected: effectClass.ModifierIsSelected(item, options, actor),
                    source
                })
            }   
        }
        return actorEffects
    }
}

class EncumberedEffect extends DSKStatusEffects {
    static ModifierIsSelected(item, options = {}, actor) {
        const burdenedSkill = item.type == "skill" && item.system.encumbers == "yes"
        const attack = !["skill", "ahnengabe", "rangeweapon"].includes(item.type) && options.mode != "damage"
        return burdenedSkill || attack
    }

    static calculateRollModifier(effectId, actor, item, options = {}) {
        if (item.type == "regenerate") return 0
        return (item.type == "skill" && item.system.encumbers == "no") ? 0 : super.calculateRollModifier(effectId, actor, item, options)
    }
}

class PainEffect extends DSKStatusEffects {
    static ModifierIsSelected(item, options = {}, actor) {
        return actor.effects.find(x => Array.from(x.statuses).includes("bloodrush")) == undefined
    }
}

class SelfconfidenceEffect extends DSKStatusEffects {
    static calculateRollModifier(effectId, actor, item, options = {}) {
        if (item.type == "regenerate") return 0
        return actor.system?.status?.selfconfidence || 0
    }
}

DSK.statusEffectClasses = {
    encumbered: EncumberedEffect,
    inpain: PainEffect,
    selfconfidence: SelfconfidenceEffect
}
