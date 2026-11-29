const { deepClone, mergeObject } = foundry.utils

export default class Migrakel {
    static async showDialog(content) {
        try {
            return await foundry.applications.api.DialogV2.wait({
                window: { title: "dsk.Migrakel.Migration" },
                content: `<p>${content}</p>`,
                buttons: [
                    {
                        action: "yes",
                        icon: "fa fa-check",
                        label: "dsk.yes",
                        default: true,
                        callback: () => true,
                    },
                    {
                        action: "cancel",
                        icon: "fas fa-times",
                        label: "dsk.cancel",
                        callback: () => false,
                    },
                ],
            })
        } catch (e) {
            return false
        }
    }

    static async refreshStatusEffects(actor, itemIds = []) {
        const origins = new Set()
        for (const id of itemIds) {
            const item = actor.items.get(id)
            if (item?.uuid) origins.add(item.uuid)
        }
        const removeEffects = []
        for (const effect of actor.effects) {
            if (!effect.origin) continue
            if (origins.has(effect.origin)) {
                removeEffects.push(effect.id)
                continue
            }
            let sourceItem
            try {
                sourceItem = await fromUuid(effect.origin)
            } catch (ev) {}
            if (!sourceItem) removeEffects.push(effect.id)
        }
        if (removeEffects.length) await actor.deleteEmbeddedDocuments("ActiveEffect", removeEffects)
    }

    static effectPatch(find) {
        const system = {}
        const effect = find.system?.effect
        if (typeof effect === "string") system.effect = effect
        else if (effect && typeof effect === "object") system.effect = deepClone(effect)
        if (["ahnengabe", "spell", "liturgy", "ritual", "ceremony", "spellextension"].includes(find.type)) {
            system.effectFormula = find.system.effectFormula ?? ""
        }
        if (find.type === "consumable") {
            system.effect0 = find.system.effect0 ?? ""
            system.effect1 = find.system.effect1 ?? ""
            system.effect2 = find.system.effect2 ?? ""
        }
        const patch = { effects: find.effects?.toObject?.() ?? [] }
        if (Object.keys(system).length) patch.system = system
        this.updateMacro(patch, find)
        return patch
    }

    static applyPatch(item, patch) {
        const newData = mergeObject(item.toObject(), patch)
        if (patch.effects) newData.effects = deepClone(patch.effects)
        if (patch.system && Object.prototype.hasOwnProperty.call(patch.system, "onUseActions")) {
            newData.system.onUseActions = deepClone(patch.system.onUseActions)
        }
        return newData
    }

    static async updateVals(actor, condition, updater) {
        const itemLibrary = game.dsk.itemLibrary;
        let itemsToDelete = [];
        let itemsToCreate = [];
        let containersIDs = new Map();
        if (condition({ type: "equipment" })) {
            const bagsToDelete = [];
            const bagsToCreate = [];
            for (let item of actor.items.filter(
                    (x) =>
                    x.type == "equipment" && x.system.category == "bags"
                )) {
                let find = await itemLibrary.findCompendiumItem(item.name, item.type);
                if (find.length > 0) {
                    find = find.find((x) => x.name == item.name && x.type == item.type);
                    if (!find) continue;

                    console.log(`MIGRATION - Updated ${item.name}`);
                    bagsToCreate.push(this.applyPatch(item, updater(find)));
                    bagsToDelete.push(item.id);
                }
            }

            await this.refreshStatusEffects(actor, bagsToDelete);
            const result = bagsToCreate.length ? await actor.createEmbeddedDocuments("Item", bagsToCreate) : [];
            for (let k = 0; k < result.length; k++) {
                containersIDs.set(bagsToDelete[k], result[k].id);
            }
            if (bagsToDelete.length) await actor.deleteEmbeddedDocuments("Item", bagsToDelete);
        }

        for (let item of actor.items.filter(
                (x) =>
                condition(x) &&
                !(x.type == "equipment" && x.system.category == "bags")
            )) {
            let find = await itemLibrary.findCompendiumItem(item.name, item.type);
            if (find.length > 0) {
                find = find.find((x) => x.name == item.name && x.type == item.type);
                if (!find) continue;

                console.log(`MIGRATION - Updated ${item.name}`);
                const newData = this.applyPatch(item, updater(find));
                if (newData.system.parent_id && containersIDs.has(newData.system.parent_id))
                    newData.system.parent_id = containersIDs.get(newData.system.parent_id);

                itemsToCreate.push(newData);
                itemsToDelete.push(item.id);
            }
        }
        await this.refreshStatusEffects(actor, itemsToDelete);
        if (itemsToCreate.length) await actor.createEmbeddedDocuments("Item", itemsToCreate);
        if (itemsToDelete.length) await actor.deleteEmbeddedDocuments("Item", itemsToDelete);
        ui.notifications.info("dsk.Migrakel.migrationDone", { localize: true });
    }

    static async updateSpellsAndLiturgies(actor) {
        if (await this.showDialog(_loc("dsk.Migrakel.spells"))) {
            const condition = (x) => {
                return ["ahnengabe", "spell", "liturgy", "ritual", "ceremony", "spellextension"].includes(x.type);
            };
            const updator = (find) => this.effectPatch(find);
            await this.updateVals(actor, condition, updator);
        }
    }

    static async updateSpecialAbilities(actor) {
        if (await this.showDialog(_loc("dsk.Migrakel.abilities"))) {
            const updator = (find) => this.effectPatch(find);

            const condition = (x) => {
                return [
                    "specialability",
                    "advantage",
                    "disadvantage",
                    "trait",
                ].includes(x.type);
            };
            await this.updateVals(actor, condition, updator);
        }
    }

    static async updateCombatskills(actor) {
        if (await this.showDialog(_loc("dsk.Migrakel.cskills"))) {
            const updator = (find) => this.effectPatch(find);
            const condition = (x) => {
                return ["combatskill"].includes(x.type);
            };
            await this.updateVals(actor, condition, updator);
        }
    }

    static async updateSkills(actor) {
        if (await this.showDialog(_loc("dsk.Migrakel.skills"))) {
            const condition = (x) => {
                return ["skill"].includes(x.type);
            };
            const updator = (find) => {
                return mergeObject(this.effectPatch(find), { img: find.img });
            };
            await this.updateVals(actor, condition, updator);
        }
    }

    static updateMacro(update, find) {
        if (["specialability", "advantage", "disadvantage"].includes(find.type)) {
            update.system ??= {}
            update.system.onUseActions = deepClone(find.system.onUseActions || {})
        }
        const onUseEffect = find.getFlag?.("dsk", "onUseEffect")
        if (onUseEffect) {
            mergeObject(update, {
                flags: { dsk: { onUseEffect } },
            });
        }
    }

    static async updateGear(actor) {
        if (await this.showDialog(_loc("dsk.Migrakel.gear"))) {
            let condition = (x) => {
                return [
                    "meleeweapon",
                    "armor",
                    "rangeweapon",
                    "equipment",
                    "poison",
                    "consumable",
                    "ammunition",
                ].includes(x.type);
            };
            let updator = (find) => mergeObject(this.effectPatch(find), { img: find.img });
            await this.updateVals(actor, condition, updator);
        }
    }
}
