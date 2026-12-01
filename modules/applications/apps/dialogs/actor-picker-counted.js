/** Pure counted-selection math for ActorPickerDialog. Safe to import from node --test. */
export default class ActorPickerCounted {
    static isCountedIntent({ selectionBudget, selectionMode } = {}) {
        return selectionBudget !== undefined || selectionMode === "counted";
    }

    static #isWholeNumberAtLeast1(value) {
        return Number.isInteger(value) && value >= 1;
    }

    static normalizeConfig({ selectionBudget, selectionPerActorMax, selectionMode } = {}) {
        if (!this.isCountedIntent({ selectionBudget, selectionMode })) {
            return { ok: true, counted: false };
        }

        if (!this.#isWholeNumberAtLeast1(selectionBudget)) {
            return { ok: false, counted: true };
        }

        let perActorMax = selectionBudget;
        if (selectionPerActorMax !== undefined && selectionPerActorMax !== null) {
            if (!this.#isWholeNumberAtLeast1(selectionPerActorMax)) {
                return { ok: false, counted: true };
            }
            perActorMax = Math.min(selectionPerActorMax, selectionBudget);
        }

        return { ok: true, counted: true, budget: selectionBudget, perActorMax };
    }

    static spent(counts = {}) {
        return Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0);
    }

    static rowMax({ budget, perActorMax, total, current }) {
        const remainingPlusCurrent = budget - (total - current);
        return Math.max(0, Math.min(perActorMax, remainingPlusCurrent));
    }

    static setCount(counts, actorId, next, { budget, perActorMax }) {
        const current = Number(counts[actorId]) || 0;
        const total = this.spent(counts);
        const max = this.rowMax({ budget, perActorMax, total, current });
        const numeric = Number(next);
        const clamped = Math.max(0, Math.min(max, Number.isFinite(numeric) ? Math.trunc(numeric) : 0));
        const nextCounts = { ...counts };
        if (clamped <= 0) delete nextCounts[actorId];
        else nextCounts[actorId] = clamped;
        return nextCounts;
    }

    static mergeCounts(counts = {}, actorIds = []) {
        const allowed = new Set(actorIds);
        const next = {};
        for (const [id, n] of Object.entries(counts)) {
            const count = Number(n) || 0;
            if (allowed.has(id) && count > 0) next[id] = count;
        }
        return next;
    }

    static buildAssignment(counts = {}) {
        const actorCounts = {};
        const actorIds = [];
        for (const [id, n] of Object.entries(counts)) {
            const count = Number(n) || 0;
            if (count <= 0) continue;
            actorCounts[id] = count;
            for (let i = 0; i < count; i += 1) actorIds.push(id);
        }
        return { actorIds, actorCounts };
    }

    static countsFromInputs(root) {
        if (!root?.querySelectorAll) return {};
        const counts = {};
        for (const input of root.querySelectorAll(".query-actor-qty")) {
            const id = input.dataset.actorId;
            const n = Number(input.value) || 0;
            if (id && n > 0) counts[id] = n;
        }
        return counts;
    }
}
