import ActorDSK from "../../documents/actor/actor-dsk.js";
import DSKStatusEffects from "../../documents/active-effect/status_effects.js";
import { ActAttackDialog } from "../apps/dialogs/dialog-react.js"

export class DSKCombatTracker extends foundry.applications.sidebar.tabs.CombatTracker {
    static PARTS = {
        header: {
            template: 'templates/sidebar/tabs/combat/header.hbs',
        },
        tracker: {
            template: 'systems/dsk/templates/system/combattracker.hbs',
        },
        footer: {
            template: 'templates/sidebar/tabs/combat/footer.hbs',
        },
    };

    static DEFAULT_OPTIONS = {
        actions: {
            aggroButton: this._onAggroButtonClicked,
        },
    };

    static _onAggroButtonClicked() {
        DSKCombatTracker.runActAttackDialog();
    }

    static runActAttackDialog() {
        if (!game.combat) return

        const combatant = game.combat.combatant
        if (game.user.isGM || combatant.isOwner)
            ActAttackDialog.showDialog(combatant.actor, combatant.tokenId)

    }

    async _prepareTurnContext(combat, combatant, index) {
        const turn = await super._prepareTurnContext(combat, combatant, index);
        const isAllowedToSeeEffects = (game.user.isGM || (combatant.actor && combatant.actor.testUserPermission(game.user, "OBSERVER")) || !(game.settings.get("dsk", "hideEffects")));
        turn.defenseCount = combatant.system.defenseCount;
        turn.roundInitiative = combatant.system.roundInitiative;

        let remainders = []
        if (combatant.actor) {
            for (const x of combatant.actor.items) {
                if (x.type == "rangeweapon" && x.system.worn.value && x.system.reloadTimeprogress > 0) {
                    const wpn = { name: x.name, remaining: ActorDSK.calcLZ(x, combatant.actor) - x.system.reloadTimeprogress }
                    if (wpn.remaining > 0) remainders.push(wpn)
                } else if (["spell", "liturgy"].includes(x.type) && x.system.castingTime.modified > 0) {
                    const wpn = { name: x.name, remaining: x.system.castingTime.modified - x.system.castingTime.progress }
                    if (wpn.remaining > 0) remainders.push(wpn)
                }
            }
        }
        remainders = remainders.sort((a, b) => a.remaining - b.remaining)

        if (remainders.length > 0) {
            turn.ongoings = `${_loc('dsk.COMBATTRACKER.ongoing')}\n${remainders.map((x) => `${x.name} - ${x.remaining}`).join("\n")}`

            turn.ongoing = remainders[0].remaining
        }

        const visible = [];
        for (const e of combatant.actor?.temporaryEffects || []) {
            if (e.statuses.has('defeated')) turn.defeated = true;
            else if (e.img && isAllowedToSeeEffects && !e.notApplicable && (game.user.isGM || !e.getFlag('dsk', 'hidePlayers')) && !e.getFlag('dsk', 'hideOnToken')) {
                visible.push(e);
            }
        }
        const effects = DSKStatusEffects.collapseTokenEffects(visible, combatant.actor).map((effect) => ({
            img: effect.img,
            name: effect.name,
        }));
        turn.effects = {
            icons: effects,
            tooltip: this._formatEffectsTooltip(effects),
        };

        return turn;
    }

    _canSortInitiative(event) {
        return game.user.isGM;
    }

    _dragStartInitiativeSort(event) {
        const dataTransfer = {
            type: 'CombatantSort',
            data: {
                combatantId: event.currentTarget.dataset.combatantId,
            },
        };
        event.dataTransfer.setData('text/plain', JSON.stringify(dataTransfer));
    }

    _dragOverInitiativeSort(event) {
        event.preventDefault();
        const fieldset = event.target.closest('.combatant');

        if (fieldset) {
            if (this.lastFieldset !== fieldset) {
                if (this.lastFieldset) {
                    this.lastFieldset.classList.remove('dragSortMarker');
                }
                fieldset.classList.add('dragSortMarker');
                this.lastFieldset = fieldset;
            }
        } else if (this.lastFieldset) {
            this.lastFieldset.classList.remove('dragSortMarker');
            this.lastFieldset = null;
        }
    }

    async _dropInitiativeSort(event) {
        event.preventDefault();
        if (this.lastFieldset) {
            this.lastFieldset.classList.remove('dragSortMarker');
            this.lastFieldset = null;
        }

        const hoverTarget = event.target.closest('.combatant');
        if (!hoverTarget) return;

        const data = JSON.parse(event.dataTransfer.getData('text/plain'));

        if (data.type !== 'CombatantSort') return;

        const combatantId = data.data.combatantId;
        const targetId = hoverTarget.dataset.combatantId;

        if (targetId === combatantId) return;

        const combatant = game.combat.combatants.get(combatantId);
        const targetCombatant = game.combat.combatants.get(targetId);

        const roundInitiative = targetCombatant.properInitiative;
        let update = {};
        if (event.ctrlKey) {
            update.initiative = roundInitiative + 0.00001;
            update.system = {
                roundInitiative: -1,
            };
        } else {
            update.system = {
                roundInitiative: roundInitiative + 0.00001,
            };
        }

        await combatant.update(update);
    }

    async _onRender(context, options) {
        await super._onRender(context, options);

        new foundry.applications.ux.DragDrop.implementation({
            dragSelector: ".combatant",
            dropSelector: ".combat-tracker",
            permissions: {
                dragstart: this._canSortInitiative.bind(this),
                drop: this._canSortInitiative.bind(this)
            },
            callbacks: {
                dragstart: this._dragStartInitiativeSort.bind(this),
                dragover: this._dragOverInitiativeSort.bind(this),
                drop: this._dropInitiativeSort.bind(this)
            }
        }).bind(this.element);
    }
}
