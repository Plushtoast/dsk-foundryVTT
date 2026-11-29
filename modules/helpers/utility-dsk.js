import ActorDSK from "../documents/actor/actor-dsk.js";
import { conditionsMatcher } from "./enrichers.js";
import DSK from "../config/config-dsk.js";
const { duplicate, mergeObject } = foundry.utils

export default class DSKUtility {
    static chatDataSetup(content, modeOverride, forceWhisper, forceWhisperIDs) {
        const legacyModeMap = {
            roll: "public",
            publicroll: "public",
            gmroll: "gm",
            blindroll: "blind",
            selfroll: "self",
        };
        const mode = modeOverride || game.settings.get("core", "messageMode");
        const messageMode = legacyModeMap[mode] || mode;
        let chatData = {
            user: game.user.id,
            messageMode,
            content: content
        };

        if (["gm", "blind"].includes(chatData.messageMode)) chatData["whisper"] = ChatMessage.getWhisperRecipients("GM").map(u => u.id);
        if (chatData.messageMode === "blind") chatData["blind"] = true;
        else if (chatData.messageMode === "self") chatData["whisper"] = [game.user.id];
        else if (chatData.messageMode === "ic") chatData["speaker"] = ChatMessage.getSpeaker();

        if (forceWhisper) {
            chatData["speaker"] = ChatMessage.getSpeaker();
            chatData["whisper"] = ChatMessage.getWhisperRecipients(forceWhisper);
        }
        if (forceWhisperIDs) {
            chatData["speaker"] = ChatMessage.getSpeaker();
            chatData["whisper"] = forceWhisperIDs;
        }

        return chatData;
    }

    static categoryLocalization(a){
        return _loc(`TYPES.Item.${a}`)
    }

    static fateAvailable(actor, group) {
        //if (group)
        //    return game.settings.get("dsk", "groupschips").split("/").map(x => Number(x))[0] > 0

        return actor.system.stats.schips.value > 0
    }

    static isActiveGM(){
        const activeGM = game.users.activeGM

        if(!activeGM) ui.notifications.warn("DSKError.requiresGM", { localize: true })

        return activeGM?.isSelf
    }

    static parseAbilityString(ability) {
        return {
            original: ability.replace(/ (FP|SR|FW|SP)?[+-]?\d{1,2}$/, '').trim(),
            name: ability.replace(/\((.+?)\)/g, "()").replace(/ (FP|SR|FW|SP)?[+-]?\d{1,2}$/, '').trim(),
            step: Number((ability.match(/[+-]?\d{1,2}$/) || [1])[0]),
            special: (ability.match(/\(([^()]+)\)/) || ["", ""])[1],
            type: ability.match(/ (FP|SP)[+-]?\d{1,2}/) ? "FP" : (ability.match(/ (FW|SR)[+-]?\d{1,2}/) ? "FW" : ""),
            bonus: ability.match(/[-+]\d{1,2}$/) != undefined
        }
    }

    static async allSkills(elems =  ["skill", "combatskill", "specialability"]) {
        const pack = game.i18n.lang == "de" ? "dsk.default" : "dsk.defaulten"
        return await this.getCompendiumEntries(pack, elems)
    }

    static escapeRegex(input) {
        const source = typeof input === 'string' || input instanceof String ? input : '';
        return source.replace(/[-[/\]{}()*+?.,\\^$|#\s]/g, '\\$&');
    }

    static replaceDies(content, inlineRoll = false) {
        let regex = /( |^)(\d{1,2})?[wWdD][0-9]+((\+|-)[0-9]+)?/g
        let roll = inlineRoll ? "" : "/roll "
        return content.replace(regex, function(str) {
            return ` [[${roll}${str.replace(/[DwW]/,"d")}]]`
        })
    }

    static toObjectIfPossible(source) {
        return typeof source.toObject === 'function' ? source.toObject(false) : duplicate(source)
    }

    static async allSkillsList(elems =  ["skill", "combatskill", "specialability"]) {
        const data = await this.allSkills(elems)
        const skills = []
        const rangeSkills = []
        const meleeSkills = []
        for(const dat of data){
            if(dat.type == "skill") skills.push(dat.name)
            else if(dat.type == "combatskill") {
                if(dat.system.weapontype == "melee") meleeSkills.push(dat.name)
                else rangeSkills.push(dat.name)
            }
        }
        return {
            skills: skills.sort((a,b) => a.localeCompare(b)), 
            rangeSkills: rangeSkills.sort((a,b) => a.localeCompare(b)),
            meleeSkills: meleeSkills.sort((a,b) => a.localeCompare(b))
        }
    }

    static replaceConditions(content) {
        if (!content) return content

        return content.replace(DSK.statusRegex.regex, (str) => conditionsMatcher([str]))
    }

    static moduleEnabled(id) {
        return game.modules.get(id) && game.modules.get(id).active
    }

    static getSpeaker(speaker) {
        let actor = ChatMessage.getSpeakerActor(speaker)
        if (!actor && canvas.tokens) {
            let token = canvas.tokens.get(speaker.token)
            if (token) actor = token.actor
        }
        if (!actor) {
            let scene = game.scenes.get(speaker.scene)
            try {
                if (scene) actor = new foundry.canvas.placeables.Token(scene.getEmbeddedDocument("Token", speaker.token))?.actor
            } catch (error) {}
        }

        return actor
    }

    static async showArtwork({ img, name, uuid, isOwner }, hide = false) {
        new foundry.applications.apps.ImagePopout({
            window: { title: hide ? (isOwner ? name : "-") : name },
            shareable: true,
            uuid,
            src: img
        }).render(true)
    }

    static renderToggle(elem) {
        if (elem.rendered) {
            if (elem._minimized) elem.maximize();
            else elem.close()
        } else elem.render(true);
    }

    static async skillByName(name) {
        const pack = game.packs.get(game.i18n.lang == "de" ? "dsk.default" : "dsk.defaulten")
        await pack.getIndex();
        const entry = pack.index.find(i => i.name === name);
        return await pack.getDocument(entry._id)
    }

    static async emptyActor(attrs = 12) {
        if (!Array.isArray(attrs)) {
            attrs = [attrs, attrs, attrs, attrs, attrs, attrs, attrs, attrs]
        }

        const actor = new ActorDSK({
            name: "Alricat",
            type: "npc",
            items: [],
            system: {
                stats: { LeP: { value: 50 }, schips: {} },
                characteristics: {
                    mu: { initial: attrs[0] },
                    kl: { initial: attrs[1] },
                    in: { initial: attrs[2] },
                    ch: { initial: attrs[3] },
                    ff: { initial: attrs[4] },
                    ge: { initial: attrs[5] },
                    ko: { initial: attrs[6] },
                    kk: { initial: attrs[7] }
                },

            }
        }, { noHook: true })
        actor.prepareData()
        return actor
    }

    static calcTokenSize(actorData, data) {
        let tokenSize = game.dsk.config.tokenSizeCategories[actorData.system.details.size]
        if (tokenSize) {
            if (tokenSize < 1) {
                mergeObject(data, {
                    texture: {
                        scaleX: tokenSize,
                        scaleY: tokenSize
                    },
                    width: 1,
                    height: 1
                })
            } else {
                const int = Math.floor(tokenSize);
                const scale = Math.max(tokenSize / int, 0.25)
                mergeObject(data, {
                    width: int,
                    height: int,
                    texture: {
                        scaleX: scale,
                        scaleY: scale
                    }
                })
            }
        }
    }

    static _calculateAdvCost(currentAdvances, type, modifier = 1) {
        return DSK.advancementCosts[type][Number(currentAdvances) + modifier]
    }

    static async getCompendiumEntries(compendium, itemType) {
        const pack = await game.packs.get(compendium)
        if (!pack) {
            ui.notifications.error("No content found")
            return []
        }

        const search = Array.isArray(itemType) ? itemType : [itemType]
        const items = (await pack.getDocuments()).filter(i => search.includes(i.type));
        return items.map(x => x.toObject());
    }

    static moneyLocalization() {
        return _loc(`dsk.moneys.${game.settings.get('dsk', 'moneyChoice')}`)
    }

    static async getFolderForType(documentType, parent = null, folderName = null, sort = 0, color = "", sorting = undefined) {
        let folder = await game.folders.contents.find(x => x.name == folderName && x.type == documentType && x.folder?.id == parent)
        if (!folder) {
            folder = await Folder.create({
                name: folderName,
                type: documentType,
                sorting: sorting || (documentType == "JournalEntry" ? "a" : "m"),
                color,
                sort,
                folder: parent
            })
        }
        return folder
    }
}
