import ActorDSK from "../../../documents/actor/actor-dsk.js";
import ItemDSK from "../../../documents/item/item-dsk.js";
import AdvantageRulesDSK from "../../../rules/advantage-rules.js";
import DiceDSK from "../../../dice/dice-dsk.js";
import DSKUtility from "../../../helpers/utility-dsk.js";
import SpecialabilityRulesDSK from "../../../rules/specialability-rules.js";
import DSKDialog from "./dialog-dsk.js";
import DialogShared from "./dialog-shared.js";
import DSK from "../../../config/config-dsk.js";
import CombatskillData from "../../../data/item/combatskill.js";
const { getProperty } = foundry.utils

export default class DSKCombatDialog extends DialogShared {
    static DEFAULT_OPTIONS = {
        position: {
            width: 700
        },
        window: {
            resizable: true,
        },
    };

    setCombatSpecTooltip(el) {
        const dataset = el.dataset;
        const step = Number(dataset.step) || 0;
        const parts = [];
        if (step > 1) parts.push(`${step} <i class="fas fa-xmark"></i>`);
        const bonusTypes = [
            { key: "atbonus", icon: "fas fa-hand-fist", label: "dsk.LocalizedAbilityModifiers.at" },
            { key: "pabonus", icon: "fas fa-shield-halved", label: "dsk.LocalizedAbilityModifiers.pa" },
            { key: "tpbonus", icon: "fas fa-heart", label: "dsk.LocalizedAbilityModifiers.tp" },
            { key: "dmmalus", icon: "fas fa-scale-balanced", label: "dsk.LocalizedAbilityModifiers.dm" },
        ];
        for (const { key, icon, label } of bonusTypes) {
            let value = 0;
            try {
                value = Roll.safeEval(dataset[key]) || 0;
            } catch {
                value = Number(dataset[key]) || 0;
            }
            if (!value) continue;
            parts.push(`<i class="${icon}"></i> ${_loc(label).toUpperCase()}: ${value}`);
        }
        if (!parts.length) {
            const name = el.querySelector("a")?.textContent?.trim();
            if (!name) return;
            parts.push(foundry.utils.escapeHTML(name));
        }
        const html = `<ul class="effects-tooltip plain"><li>${parts.join("</li><li>")}</li></ul>`;
        game.tooltip.activate(el, { html });
    }

    async _onRender(context, options) {
        await super._onRender(context, options);

        const html = $(this.element);
        const specAbs = html.find(".specAbs");

        specAbs.on('mouseenter', (ev) => {
            this.setCombatSpecTooltip(ev.currentTarget);
            if (ev.currentTarget.getElementsByClassName("hovermenu").length == 0) {
                let div = document.createElement("div");
                div.classList.add("hovermenu");
                let post = document.createElement("i");
                post.classList.add("fas", "fa-comment");
                post.title = _loc("dsk.SHEET.PostItem");
                post.addEventListener("mousedown", this._postItem, false);
                div.appendChild(post);
                ev.currentTarget.appendChild(div);
            }
        });

        specAbs.on('mouseleave', (ev) => {
            let e = ev.toElement || ev.relatedTarget;
            if (e.parentNode == this || e == this) return;
            ev.currentTarget.querySelectorAll(".hovermenu").forEach((e) => e.remove());
        });

        html.on("mousedown", ".specAbs", (ev) => {
            if (html.find(".opportunityAttack").is(":checked")) {
                ui.notifications.error("dsk.DSKError.opposedAttackNoSpecAbs", { localize: true });
                return;
            }
            const elem = $(ev.currentTarget);
            let step = Number(elem.attr("data-step"));
            const maxStep = Number(elem.attr("data-max-step"));
            const subcategory = Number(elem.attr("data-category"));

            if (ev.button == 0) {
                step = Math.min(maxStep, step + 1);
                if ([0, 1].includes(subcategory) && game.settings.get("dsk", "limitCombatSpecAbs")) {
                    const siblings = elem.siblings(`[data-category="${subcategory}"]`);
                    siblings.removeClass("active").attr("data-step", 0);
                    siblings.find(".step").text(DialogShared.roman[0]);
                }
            } else if (ev.button == 2) {
                step = Math.clamp(maxStep, 0, step - 1);
            }
            elem.attr("data-step", step);
            if (step > 0) {
                elem.addClass("active");
            } else {
                elem.removeClass("active");
            }
            elem.find(".step").text(DialogShared.roman[step]);
            this.setCombatSpecTooltip(ev.currentTarget);
            this.calculateModifier();
        });

        html.find(".opportunityAttack").on('change', (ev) => {
            if ($(ev.currentTarget).is(":checked")) {
                for (let k of html.find(".specAbs")) {
                    $(k).removeClass("active").attr("data-step", 0).find(".step").text("");
                }
            }
        });

        html.on("change", "input,select", ev => this.calculateModifier(ev));
        html.find(".modifiers option").on('mousedown', (ev) => this.calculateModifier(ev));
        html.find('.quantity-click').on('mousedown', ev => this.calculateModifier(ev));

        let targets = this.readTargets();
        this.calculateModifier();

        const that = this;
        this.checkTargets = setInterval(function() {
            targets = that.compareTargets(html, targets);
        }, 500);
    }

    async close(options = {}) {
        clearInterval(this.checkTargets);
        return await super.close(options);
    }

    _postItem(ev) {
        ev.stopPropagation();
        const elem = $(ev.currentTarget).closest(".specAbs");
        const actorId = elem.attr("data-actor");
        const id = elem.attr("data-id");

        const actor = game.actors.get(actorId);
        actor.items.get(id).postItem();

        return false;
    }

    recallSettings(speaker, source, mode) {
        super.recallSettings(speaker, source, mode)
        this.prepareWeapon()
        return this
    }

    prepareWeapon() {
        let weapon
        const source = this.dialogData.source
        const actor = DSKUtility.getSpeaker(this.dialogData.speaker)

        if (actor) {
            if (["meleeweapon", "rangeweapon"].includes(source.type)) {
                const combatskill = source.system.combatskill
                let skill = CombatskillData._calculateCombatSkillValues(actor.items.find((x) => x.type == "combatskill" && x.name == combatskill).toObject(),
                actor.system)
                
                switch (source.type) {
                    case "meleeweapon":
                        weapon = ActorDSK._prepareMeleeWeapon(source, [skill], actor)
                        break
                    case "rangeweapon":
                        weapon = ActorDSK._prepareRangeWeapon(source, [], [skill], actor)
                        break
                }
                if (this.dialogData.mode == "attack") {
                    this.dialogData.rollValue = weapon.attack
                } 
            } 
             else {
                if (this.dialogData.mode == "attack") {
                    this.dialogData.rollValue = Number(source.system.at)
                } 
            }
        }

    }

    prepareFormRecall(html) {
        super.prepareFormRecall(html);
        if (canvas.scene && game.settings.get("dsk", "sightAutomationEnabled")) {
            const darkness = canvas.scene ? canvas.scene.darkness : 0;
            const threholds = game.settings
                .get("dsk", "sightOptions")
                .split("|")
                .map((x) => Number(x));
            let level = 0;
            while (threholds[level] <= darkness) level += 1;

            const actor = DSKUtility.getSpeaker(this.dialogData.speaker);
            if (actor) {
                const darkSightLevel = AdvantageRulesDSK.vantageStep(actor, _loc("dsk.LocalizedIDs.darksight")) + SpecialabilityRulesDSK.abilityStep(actor, _loc("dsk.LocalizedIDs.sappeurStyle"));
                const blindCombat = SpecialabilityRulesDSK.abilityStep(actor, _loc("dsk.LocalizedIDs.blindFighting"));
                if (level < 4 && level > 0) {
                    if (darkSightLevel > 1) {
                        level = 0;
                    } else {
                        level = Math.max(0, level - darkSightLevel);


                        level = Math.min(
                            4,
                            level + AdvantageRulesDSK.vantageStep(actor, _loc("dsk.LocalizedIDs.nightBlind"))
                        );
                    }
                }

                level = Math.max(0, level - blindCombat);
            }

            const elem = html.find(`[name="vision"] option:nth-child(${level + 1})`);
            if (elem.length) elem[0].selected = true;
        }
    }

    
    calculateModifier() {
        if (this.dialogData.mode == "damage") return

        const source = this.dialogData.source
        const isMelee = (source.type == "trait" && getProperty(source, "system.traitType") == "meleeAttack") || source.type == "meleeweapon"
        const testData = { source: this.dialogData.source, extra: { options: {} } }
        const actor = DSKUtility.getSpeaker(this.dialogData.speaker)
        const html = $(this.element)
        isMelee ? DSKCombatDialog.resolveMeleeDialog(testData, {}, html, actor, {}, -2, this.dialogData.mode) :
            DSKCombatDialog.resolveRangeDialog(testData, {}, html, actor, {}, this.dialogData.mode, -2)

        this.dialogData.modifier = DiceDSK._situationalModifiers(testData)
        this.updateRollButton(this.readTargets())
    }

    static resolveMeleeDialog(testData, cardOptions, html, actor, options, multipleDefenseValue, mode) {
        this._resolveDefault(testData, cardOptions, html, actor, options);

        //TODO move this to situational modifiers only
        const form = html[0].tagName == 'FORM' ? html[0] : html.find('form')[0]
        const data = new foundry.applications.ux.FormDataExtended(form).object
            //testData.rangeModifier = html.find('[name="distance"]').val();
        testData.opposingWeaponSize = data.weaponsize
        testData.narrowSpace = data.narrowSpace
        testData.attackOfOpportunity = this.attackOfOpportunity(testData.situationalModifiers, data);
        testData.situationalModifiers.push(
            ItemDSK.parseValueType(_loc("dsk.sight"), data.vision || 0), {
                name: _loc("dsk.attackFromBehind"),
                value: data.attackFromBehind ? -4 : 0,
            }, {
                name: _loc("dsk.MODS.damage"),
                damageBonus: data.damageModifier,
                value: 0,
                step: 1,
            }, {
                name: _loc("dsk.defenseCount", { malus: -1 * multipleDefenseValue }),
                dmmalus: (Number(data.defenseCount) || 0) * multipleDefenseValue * -1,
                value: (Number(data.defenseCount) || 0) * multipleDefenseValue * -1,
                type: "defenseMalus"
            }, {
                name: _loc("dsk.wrongHand"),
                value: data.wrongHand ? -4 : 0,
            }, {
                name: _loc("dsk.advantageousPosition"),
                value: data.advantageousPosition ? 2 : 0,
            },
            {
                name: _loc("dsk.sizeCategory"),
                value: DSK.meleeSizeModifier[data.size],
            },
            ...ItemDSK.getSpecAbModifiers(html, mode)
        );
        if (mode == "attack") {
            testData.situationalModifiers.push({
                name: _loc("dsk.doubleAttack"),
                value: data.doubleAttack ?
                    -3 + Math.floor(SpecialabilityRulesDSK.abilityStep(actor, _loc("dsk.LocalizedIDs.twoWeaponCombat")) * 1.5) : 0,
            });
        }
    }

    static resolveRangeDialog(testData, cardOptions, html, actor, options, multipleDefenseValue) {
        this._resolveDefault(testData, cardOptions, html, actor, options);

        //TODO move this to situational modifiers only
        const form = html[0].tagName == 'FORM' ? html[0] : html.find('form')[0]
        const data = new foundry.applications.ux.FormDataExtended(form).object
        testData.rangeModifier = data.distance

        testData.situationalModifiers.push({
                name: _loc("dsk.target") + " " + html.find('[name="targetMovement"] option:selected').text(),
                value: Number(data.targetMovement) || 0,
            }, {
                name: _loc("dsk.shooter") + " " + html.find('[name="shooterMovement"] option:selected').text(),
                value: Number(data.shooterMovement) || 0,
            }, {
                name: _loc("dsk.mount") + " " + html.find('[name="mountedOptions"] option:selected').text(),
                value: Number(data.mountedOptions) || 0,
            },
            {
                name: _loc("dsk.defenseCount", { malus: -1 * multipleDefenseValue }),
                dmmalus: (Number(data.defenseCount) || 0) * multipleDefenseValue * -1,
                value: (Number(data.defenseCount) || 0) * multipleDefenseValue * -1,
                type: "defenseMalus"
            },
            {
                name: _loc("dsk.rangeMovementOptions.QUICKCHANGE"),
                value: data.quickChange ? -4 : 0,
            }, {
                name: _loc("dsk.MODS.combatTurmoil"),
                value: data.combatTurmoil ? -2 : 0,
            }, {
                name: _loc("dsk.aim"),
                value: Number(data.aim) || 0,
            }, {
                name: _loc("dsk.MODS.damage"),
                damageBonus: data.damageModifier,
                value: 0,
                step: 1,
            }, {
                name: _loc("dsk.sight"),
                value: Number(data.vision || 0),
            },
            ...ItemDSK.getSpecAbModifiers(html, "attack"), 
            {
                name: _loc("dsk.sizeCategory"),
                value: DSK.rangeSizeModifier[data.size],
            }
        );
    }

    static _resolveDefault(testData, cardOptions, html, actor, options) {
        cardOptions.messageMode = html.find('[name="messageMode"]:checked').val();
        testData.situationalModifiers = ActorDSK._parseModifiers(html);
        ActorDSK.schipsModifier(html, testData.situationalModifiers)
        testData.vw = html.find('[name="vw"]').val()
        foundry.utils.mergeObject(testData.extra.options, options);
    }

    static attackOfOpportunity(situationalModifiers, formData) {
        let value = formData.opportunityAttack ? -8 : 0;
        if (value) {
            situationalModifiers.push({
                name: _loc("dsk.opportunityAttack"),
                value,
            });
            const enemySense = _loc("dsk.LocalizedIDs.enemySense")
            game.user.targets.forEach((target) => {
                if (target.actor) {
                    if (target.actor.items.find((x) => x.type == "specialability" && x.name == enemySense)) {
                        situationalModifiers.push({
                            name: enemySense,
                            value,
                        });
                        return;
                    }
                }
            });
        }
        return value != 0;
    }

    static getRollButtons(testData, dialogOptions, resolve, reject) {
        let buttons = DSKDialog.getRollButtons(testData, dialogOptions, resolve, reject);
        if (
            testData.source.type == "rangeweapon" ||
            (testData.source.type == "trait" && testData.source.system.traitType == "rangeAttack")
        ) {
            const LZ =
                testData.source.type == "trait" ?
                Number(testData.source.system.lz) :
                ActorDSK.calcLZ(testData.source, testData.extra.actor)
            const progress = testData.source.system.reloadTimeprogress
            if (progress < LZ) {
                buttons.push({
                    action: "reloadButton",
                    label: `${_loc("dsk.WEAPON.reload")} (${progress}/${LZ})`,
                    callback: async (event, button, dialog) => {
                        const actor = await DSKUtility.getSpeaker(testData.extra.speaker)
                        await actor.updateEmbeddedDocuments("Item", [
                            { _id: testData.source._id, "system.reloadTimeprogress": progress + 1 },
                        ])
                        const infoMsg = _loc("dsk.WEAPON.isReloading", {
                            actor: testData.extra.actor.name,
                            item: testData.source.name,
                            status: `${progress + 1}/${LZ}`,
                        })
                        await ChatMessage.create(DSKUtility.chatDataSetup(infoMsg))
                    },
                })
            }
        }
        return buttons
    }
}
