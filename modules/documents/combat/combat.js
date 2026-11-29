import "./repeating-effects.js";

export class DSKCombat extends Combat {
    constructor(data, context) {
        super(data, context);
    }

    async refreshTokenbars() {
        if (game.dsk.apps.tokenHotbar) game.dsk.apps.tokenHotbar.updateDSKHotbar()
    }

    _onCreate(data, options, userId) {
        super._onCreate(data, options, userId);
        this.refreshTokenbars()
    }

    _onDelete(options, userId) {
        super._onDelete(options, userId);
        this.refreshTokenbars()
    }

    async previousRound() {
        await this.clearRoundState();
        return await super.previousRound();
    }

    async nextRound() {
        await this.clearRoundState();
        return await super.nextRound()
    }

    _sortCombatants(a, b) {
        let ia = Number.isNumeric(a.initiative) ? a.initiative : -Infinity;
        let ib = Number.isNumeric(b.initiative) ? b.initiative : -Infinity;

        if (a.system.roundInitiative >= 0) ia = a.system.roundInitiative;
        if (b.system.roundInitiative >= 0) ib = b.system.roundInitiative

        return (ib - ia) || (a.id > b.id ? 1 : -1);
    }

    async clearRoundState() {
        if (game.user.isGM) {
            for (let k of this.turns) {
                await k.update({ 'system.defenseCount': 0, "system.roundInitiative": -1 });
            }
        } else {
            await game.socket.emit('system.dsk', {
                type: 'clearCombat',
                payload: {},
            });
        }
    }

    async getDefenseCount(speaker) {
        const comb = this.getCombatantFromActor(speaker);
        return comb?.system.defenseCount
    }

    getCombatantFromActor(speaker) {
        if (!speaker) return undefined;

        if (speaker.token) {
            return this.combatants.find(combatant => combatant.tokenId === speaker.token);
        } else if (speaker.actor) {
            return this.combatants.find(combatant => combatant.actorId === speaker.actor);
        }

        return undefined;
    }

    async updateDefenseCount(speaker) {
        if (game.user.isGM) {
            const comb = this.getCombatantFromActor(speaker);
            if (comb && !comb.actor.system.config.defense) {
                await comb.update({ 'system.defenseCount': comb.system.defenseCount + 1 });
            }
        } else {
            await game.socket.emit('system.dsa5', {
                type: 'updateDefenseCount',
                payload: {
                    speaker,
                },
            });
        }
    }
}
