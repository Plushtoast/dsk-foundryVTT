import RuleChaos from "../rule_chaos.js";
import DSKSoundEffect from "../../helpers/media/dsk-soundeffect.js";
import DSKUtility from "../../helpers/utility-dsk.js";
const { duplicate } = foundry.utils

export default class OnUseEffect {
    constructor(item) {
        this.item = item;
    }

    async callMacro(packName, name, args = {}) {
        const pack = game.packs.get(packName);
        let documents = await pack.getDocuments({ name });
        if (!documents.length) {
            for (let pack of game.packs.filter(x => x.documentName == "Macro" && /\(internal\)/.test(x.metadata.label))) {
                documents = await pack.getDocuments({ name });
                if (documents.length) break
            }
        }
        let result = {};
        if (documents.length) {
            const body = `(async () => {${documents[0].command}})()`;
            const fn = Function("args", "actor", "item", body);
            try {
                args.result = result;
                await fn.call(this, args, this.item.actor, this.item);
            } catch (err) {
                ui.notifications.error(
                    `There was an error in your macro syntax. See the console (F12) for details`
                );
                console.error(err);
                result.error = true;
            }
        } else {
            ui.notifications.error(
                _loc("dsk.DSKError.macroNotFound", { name })
            );
        }
        return result;
    }

    async executeOnUseEffect() {
        if (!game.user.can("MACRO_SCRIPT")) {
            return ui.notifications.warn(
                `You are not allowed to use JavaScript macros.`
            );
        }
        if (!this.item.actor) return;

        const actions = OnUseEffect.executableActions(this.item);
        let macro = actions[0]?.macro || "";
        if (actions.length > 1) {
            macro = await foundry.applications.api.DialogV2.wait({
                window: { title: "dsk.SHEET.onUseEffect" },
                buttons: [
                    ...actions.map((action) => ({
                        action: action.id,
                        label: action.name,
                        callback: () => action.macro,
                    })),
                    { action: "cancel", label: "dsk.cancel", callback: () => "" },
                ],
            });
        }
        if (!String(macro || "").trim()) return;
        const body = `(async () => {${macro}})()`;
        const fn = Function("item", "actor", body);
        try {
            await fn.call(this, this.item, this.item.actor);
        } catch (err) {
            ui.notifications.error(
                `There was an error in your macro syntax. See the console (F12) for details`
            );
            console.error(err);
            console.warn(err.stack);
        }
    }

    static executableActions(item) {
        const actions = Object.entries(item?.system?.onUseActions || {})
            .map(([id, action]) => ({
                id,
                name: action?.name || item?.name || "",
                macro: action?.macro || "",
            }))
            .filter((action) => action.macro.trim());
        if (actions.length) return actions;
        const legacy = item?.getFlag?.("dsk", "onUseEffect") ?? item?.flags?.dsk?.onUseEffect;
        const macro = String(legacy || "").trim();
        return macro ? [{ id: "legacy", name: item?.name || "", macro }] : [];
    }

    static embeddedMacro(item) {
        return OnUseEffect.executableActions(item).length > 0;
    }

    static getOnUseEffect(item) {
        return OnUseEffect.executableActions(item)[0]?.macro || "";
    }

    async automatedAnimation(successLevel, options = {}) {
        if (DSKUtility.moduleEnabled("autoanimations")) {
            console.warn("Animations for on use effects not enabled yet");
        }
    }

    effectDummy(name, changes, duration) {
        return {
            name,
            img: "icons/svg/aura.svg",
            system: { changes: changes.map(change => ({ ...change, type: change.type ?? OnUseEffect.modeToType(change.mode) })) },
            duration,
            flags: {
                dsk: {
                    value: null,
                    description: name
                },
            },
        };
    }

    static modeToType(mode) {
        return ["custom", "multiply", "add", "downgrade", "upgrade", "override"][Number(mode)] ?? mode;
    }

    async socketedConditionAddActor(actors, data) {
        if (game.user.isGM) {
            const systemCon = typeof data === "string";
            if (systemCon) {
                data = duplicate(CONFIG.statusEffects[data]);
                data.name = _loc(data.name);
            }

            const names = [];
            for (let actor of actors) {
                if (systemCon) await actor.addCondition(data, 1, false, false);
                else await actor.addCondition(data);

                names.push(actor.name);
            }
            await this.createInfoMessage(data, names);
        } else {
            const payload = {
                id: this.item.uuid,
                data,
                actors: actors.map((x) => x.id),
            };
            game.socket.emit("system.dsk", {
                type: "socketedConditionAddActor",
                payload,
            });
        }
    }

    async createInfoMessage(data, names, added = true) {
        if (names.length) {
            const format = added ? "ActiveEffects.appliedEffect" : "ActiveEffects.removedEffect"
            const infoMsg = _loc(format, {
                source: data.label,
                target: names.join(", "),
            });
            await ChatMessage.create(DSKUtility.chatDataSetup(infoMsg));
        }
    }

    async socketedRemoveCondition(targets, coreId, amount = 1) {
        if (game.user.isGM) {
            const names = [];
            for (let target of targets) {
                const token = canvas.tokens.get(target);
                if (token.actor) {
                    await token.actor.removeCondition(coreId, amount, false);
                    names.push(token.name);
                }
            }
            const data = CONFIG.statusEffects[coreId];
            data.name = _loc(data.name);
            await this.createInfoMessage(data, names, false);
        } else {
            const payload = {
                id: this.item.uuid,
                coreId,
                targets,
            };
            game.socket.emit("system.dsk", {
                type: "socketedRemoveCondition",
                payload,
            });
        }
    }

    async socketedActorTransformation(targets, update) {
        if (game.user.isGM) {
            for (let target of targets) {
                const token = canvas.tokens.get(target);
                if (token.actor) {
                    await token.actor.update(update)
                }
            }
        } else {
            const payload = {
                id: this.item.uuid,
                targets,
                update
            };
            game.socket.emit("system.dsk", {
                type: "socketedActorTransformation",
                payload,
            });
        }
    }

    async socketedConditionAdd(targets, data) {
        if (game.user.isGM) {
            const systemCon = typeof data === "string";
            if (systemCon) {
                data = duplicate(CONFIG.statusEffects[data]);
                data.name = _loc(data.name);
            }

            const names = [];
            for (let target of targets) {
                const token = canvas.tokens.get(target);
                if (token.actor) {
                    if (systemCon) await token.actor.addCondition(data, 1, false, false);
                    else await token.actor.addCondition(data);

                    names.push(token.name);
                }
            }
            await this.createInfoMessage(data, names);
        } else {
            const payload = {
                id: this.item.uuid,
                data,
                targets,
            };
            game.socket.emit("system.dsk", {
                type: "socketedConditionAdd",
                payload,
            });
        }
    }
}
