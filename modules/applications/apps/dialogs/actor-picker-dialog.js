import QueryOrchestrator from "../../../rules/queries/query-orchestrator.js";
import RuleChaos from "../../../rules/rule_chaos.js";
import ActorPickerCounted from "./actor-picker-counted.js";
import { ACTOR_SOURCES, uniqueById, visibleSceneToken, withSourcePreselection } from "./actor-picker-filters.js";
import { makeDialogContentScrollable } from "./dialog-scroll.js";

const { renderTemplate } = foundry.applications.handlebars;

export default class ActorPickerDialog extends foundry.applications.api.DialogV2 {
    static ACTOR_SOURCES = ACTOR_SOURCES;
    static TEMPLATE = "systems/dsk/templates/dialog/actor-picker-dialog.hbs";
    static ROW_TEMPLATE = "systems/dsk/templates/dialog/parts/actor-picker-row.hbs";

    static DEFAULT_OPTIONS = {
        actions: {
            actorSource: this.onActorSource,
            selectAll: this.onSelectAll,
            selectNone: this.onSelectNone,
        },
    };

    static onActorSource(event, target) {
        if (target.getAttribute("aria-pressed") === "true") return;

        const nav = target.closest(".query-actor-source-toggle");
        for (const btn of nav.querySelectorAll("button[data-source]")) {
            btn.setAttribute("aria-pressed", btn === target ? "true" : "false");
        }
        return this.switchActorSource(target.dataset.source);
    }

    static onSelectAll() {
        for (const checkbox of this.element.querySelectorAll(".query-actor-selector")) {
            if (!checkbox.closest(".query-actor-row")?.hidden) checkbox.checked = true;
        }
        ActorPickerDialog.syncSelectedState(this.element);
    }

    static onSelectNone() {
        for (const checkbox of this.element.querySelectorAll(".query-actor-selector")) {
            if (!checkbox.closest(".query-actor-row")?.hidden) checkbox.checked = false;
        }
        ActorPickerDialog.syncSelectedState(this.element);
    }

    static selectionModeFrom(element) {
        return element.querySelector(".query-actor-picker")?.dataset.selectionMode || "multiple";
    }

    static countedConfigFrom(element) {
        const picker = element?.querySelector?.(".query-actor-picker") || element;
        if (picker?.dataset?.selectionMode !== "counted") return null;
        return {
            budget: Number(picker.dataset.selectionBudget),
            perActorMax: Number(picker.dataset.selectionPerActorMax),
        };
    }

    static buildActorEntry(actor) {
        const { designatedUser } = QueryOrchestrator.resolveDesignatedUser(actor);
        const isActiveCharacter = designatedUser?.character?.id === actor.id;
        const actorTypeKey = `TYPES.Actor.${actor.type}`;
        const actorType = game.i18n.has(actorTypeKey) ? _loc(actorTypeKey) : actor.type;
        const metaParts = [];
        if (designatedUser) metaParts.push(designatedUser.name);
        if (actorType) metaParts.push(actorType);

        return {
            id: actor.id,
            name: actor.name,
            img: actor.img,
            meta: metaParts.join(" - "),
            isActiveCharacter,
            isPlayerOwned: actor.hasPlayerOwner,
            hasOnlinePlayer: !!designatedUser,
        };
    }

    static heroActors() {
        const owned = game.actors.filter((actor) => actor.hasPlayerOwner);
        const assigned = game.users.map((user) => user.character).filter(Boolean);
        return uniqueById([...owned, ...assigned]);
    }

    static sceneActors() {
        const scene = canvas?.scene;
        if (!scene) return [];
        const isGM = game.user.isGM;
        return uniqueById(
            scene.tokens
                .filter((token) => visibleSceneToken(token, { isGM }))
                .map((token) => token.actor)
        );
    }

    static assignedActors() {
        return uniqueById(game.users.map((user) => user.character).filter(Boolean));
    }

    static actorsBySource(source) {
        switch (source) {
            case ACTOR_SOURCES.heroes:
                return this.heroActors();
            case ACTOR_SOURCES.scene:
                return this.sceneActors();
            case ACTOR_SOURCES.assigned:
                return this.assignedActors();
            default:
                return this.heroActors();
        }
    }

    static availableSources() {
        const sources = [];
        if (this.heroActors().length) {
            sources.push({ key: ACTOR_SOURCES.heroes, icon: "fa-solid fa-people-group", tooltip: "dsk.QUERIES.ACTORSOURCE.heroes" });
        }
        if (this.sceneActors().length) {
            sources.push({ key: ACTOR_SOURCES.scene, icon: "fa-solid fa-map", tooltip: "dsk.QUERIES.ACTORSOURCE.scene" });
        }
        if (this.assignedActors().length) {
            sources.push({ key: ACTOR_SOURCES.assigned, icon: "fa-solid fa-user", tooltip: "dsk.QUERIES.ACTORSOURCE.assigned" });
        }
        return sources;
    }

    static applySourcePreselection(entries, source) {
        return withSourcePreselection(entries, source);
    }

    static buildActorPickerData({ existingIds = new Set(), actors, source } = {}) {
        const resolvedActors = actors ?? (source ? this.actorsBySource(source) : this.heroActors());
        return resolvedActors
            .filter((actor) => !existingIds.has(actor.id))
            .map((actor) => this.buildActorEntry(actor))
            .sort((a, b) => {
                const aPriority = a.isActiveCharacter ? 2 : a.isPlayerOwned ? 1 : 0;
                const bPriority = b.isActiveCharacter ? 2 : b.isPlayerOwned ? 1 : 0;
                if (aPriority !== bPriority) return bPriority - aPriority;
                return a.name.localeCompare(b.name, game.i18n.lang);
            });
    }

    static buildInitialEntries({ defaultSource, entryFilter, counted = false }) {
        const actorSources = this.availableSources();
        const initialSource = actorSources.some((source) => source.key === defaultSource)
            ? defaultSource
            : actorSources[0]?.key;

        let entries = initialSource ? this.buildActorPickerData({ source: initialSource }) : [];
        if (entryFilter) entries = entries.filter(entryFilter);
        if (counted) {
            entries = entries.map((entry) => ({ ...entry, count: 0, preselected: false }));
        } else if (initialSource) {
            entries = this.applySourcePreselection(entries, initialSource);
        }
        return {
            entries,
            initialSource,
            actorSources: actorSources.map((source) => ({ ...source, pressed: source.key === initialSource })),
        };
    }

    async _onRender(context, options) {
        await super._onRender(context, options);

        const html = $(this.element);
        html.find(".select2").select2({ width: "100%" });
        this.bindQuantityClicks();

        this._countedConfig = ActorPickerDialog.countedConfigFrom(this.element);
        ActorPickerDialog.bindSearchFilter(this.element);
        ActorPickerDialog.bindActorRowEvents(this.element);
        this.bindCountedQtyEvents();
        this.bindDropEvents();
        this.syncCountedUi();
        makeDialogContentScrollable(this);

        if (this._onPickerRender && !this._pickerRenderBound) {
            this._pickerRenderBound = true;
            this._onPickerRender(this);
        }
    }

    bindQuantityClicks() {
        const root = this.element;
        if (!root || root.dataset.quantityBound === "true") return;
        root.dataset.quantityBound = "true";
        root.addEventListener("mousedown", (event) => {
            const target = event.target.closest?.(".quantity-click");
            if (!target || (event.button !== 0 && event.button !== 2)) return;
            event.preventDefault();
            const val = { val: Number(target.value) };
            RuleChaos.increment(event, val, "val");
            target.value = val.val;
            target.dispatchEvent(new Event("input", { bubbles: true }));
            target.dispatchEvent(new Event("change", { bubbles: true }));
        });
    }

    static onActorSearchFilter(_event, query, rgx, html) {
        for (const row of html.querySelectorAll(".query-actor-row")) {
            if (!query) {
                row.hidden = false;
                continue;
            }
            const searchable = [row.dataset.actorName || "", row.dataset.actorMeta || ""];
            row.hidden = !searchable.some((value) => rgx.test(foundry.applications.ux.SearchFilter.cleanQuery(value)));
        }
    }

    static bindSearchFilter(element) {
        if (element.dataset.actorPickerSearchBound === "true") return;

        const searchFilter = new foundry.applications.ux.SearchFilter({
            inputSelector: "input.actorsearch[type=search]",
            contentSelector: ".query-actor-list",
            callback: ActorPickerDialog.onActorSearchFilter,
        });
        searchFilter.bind(element);
        element.querySelector("input.actorsearch")?.addEventListener("keydown", (event) => {
            if (event.key === "Enter") event.preventDefault();
        });
        element.dataset.actorPickerSearchBound = "true";
    }

    static syncSelectedState(element) {
        const counted = ActorPickerDialog.countedConfigFrom(element);
        element.querySelectorAll(".query-actor-row").forEach((row) => {
            if (counted) {
                const qty = Number(row.querySelector(".query-actor-qty")?.value) || 0;
                row.classList.toggle("selected", qty > 0);
                return;
            }
            const selector = row.querySelector(".query-actor-selector");
            row.classList.toggle("selected", !!selector?.checked);
        });
    }

    static bindActorRowEvents(element) {
        const picker = element.querySelector(".query-actor-picker");
        if (!picker || picker.dataset.actorPickerBound === "true") return;
        picker.dataset.actorPickerBound = "true";
        picker.addEventListener("change", (event) => {
            if (event.target.closest(".query-actor-selector")) {
                ActorPickerDialog.syncSelectedState(element);
            }
        });
        ActorPickerDialog.syncSelectedState(element);
    }

    bindCountedQtyEvents() {
        const picker = this.element.querySelector(".query-actor-picker");
        if (!picker || !this._countedConfig || picker.dataset.countedQtyBound === "true") return;
        picker.dataset.countedQtyBound = "true";

        const apply = () => this.applyCountedInputs();
        picker.addEventListener("change", (event) => {
            if (event.target.closest(".query-actor-qty")) apply();
        });
        picker.addEventListener("input", (event) => {
            if (event.target.closest(".query-actor-qty")) apply();
        });
    }

    applyCountedInputs() {
        const cfg = this._countedConfig || ActorPickerDialog.countedConfigFrom(this.element);
        if (!cfg) return;

        let counts = {};
        for (const input of this.element.querySelectorAll(".query-actor-qty")) {
            counts = ActorPickerCounted.setCount(counts, input.dataset.actorId, input.value, cfg);
        }
        this._countedCounts = counts;
        this.syncCountedUi();
    }

    syncCountedUi() {
        const cfg = this._countedConfig || ActorPickerDialog.countedConfigFrom(this.element);
        if (!cfg) return;

        const counts = this._countedCounts ?? ActorPickerCounted.countsFromInputs(this.element);
        this._countedCounts = counts;
        const total = ActorPickerCounted.spent(counts);

        for (const input of this.element.querySelectorAll(".query-actor-qty")) {
            const id = input.dataset.actorId;
            const current = counts[id] || 0;
            input.value = current;
            input.max = ActorPickerCounted.rowMax({ ...cfg, total, current });
            input.closest(".query-actor-row")?.classList.toggle("selected", current > 0);
        }

        const hint = this.element.querySelector(".query-actor-counted-budget");
        if (hint) hint.textContent = game.i18n.format("dsk.QUERIES.ACTORSOURCE.countedBudget", { spent: total, budget: cfg.budget });
    }

    static selectedActorIds(form) {
        return Array.from(form.querySelectorAll('input[name="queryActor"]:checked')).map((el) => el.value);
    }

    static confirmResult(form, callback) {
        const counted = ActorPickerDialog.countedConfigFrom(form);
        if (counted) {
            const assignment = ActorPickerCounted.buildAssignment(ActorPickerCounted.countsFromInputs(form));
            if (callback) return callback({ ...assignment, form });
            return assignment;
        }
        const actorIds = this.selectedActorIds(form);
        if (callback) return callback({ actorIds, form });
        return actorIds;
    }

    async switchActorSource(source) {
        const selectionMode = ActorPickerDialog.selectionModeFrom(this.element);
        const counted = selectionMode === "counted";
        let actors = ActorPickerDialog.buildActorPickerData({ source });
        const entryFilter = this._entryFilter ?? this.options.entryFilter;
        if (entryFilter) actors = actors.filter(entryFilter);
        if (counted) {
            const live = ActorPickerCounted.countsFromInputs(this.element);
            this._countedCounts = ActorPickerCounted.mergeCounts(live, actors.map((actor) => actor.id));
            actors = actors.map((actor) => ({ ...actor, count: this._countedCounts[actor.id] || 0, preselected: false }));
        } else {
            actors = ActorPickerDialog.applySourcePreselection(actors, source);
        }

        const list = this.element.querySelector(".query-actor-list");
        if (!list) return;

        const rows = await Promise.all(
            actors.map((actor) => renderTemplate(ActorPickerDialog.ROW_TEMPLATE, { actor, selectionMode }))
        );
        list.innerHTML = rows.join("");
        if (counted) this.syncCountedUi();
        else ActorPickerDialog.syncSelectedState(this.element);

        const searchInput = this.element.querySelector("input.actorsearch");
        if (searchInput) searchInput.value = "";
    }

    bindDropEvents() {
        const list = this.element.querySelector(".query-actor-list");
        if (!list || list.dataset.actorPickerDropBound === "true") return;
        list.dataset.actorPickerDropBound = "true";

        list.addEventListener("dragover", (event) => event.preventDefault());
        list.addEventListener("drop", async (event) => {
            event.preventDefault();
            let data;
            try {
                data = JSON.parse(event.dataTransfer.getData("text/plain"));
            } catch {
                return;
            }
            if (data.type !== "Actor") return;

            const actor = await Actor.implementation.fromDropData(data);
            if (!actor) return;
            if (list.querySelector(`[data-actor-id="${actor.id}"]`)) return;

            const entry = ActorPickerDialog.buildActorEntry(actor);
            const selectionMode = ActorPickerDialog.selectionModeFrom(this.element);
            if (selectionMode === "counted") {
                entry.count = 0;
                entry.preselected = false;
            }
            const fragment = document.createRange().createContextualFragment(
                await renderTemplate(ActorPickerDialog.ROW_TEMPLATE, { actor: entry, selectionMode })
            );
            list.appendChild(fragment);
            ActorPickerDialog.bindActorRowEvents(this.element);
            if (selectionMode === "counted") this.syncCountedUi();
            else ActorPickerDialog.syncSelectedState(this.element);
        });
    }

    static focusExisting(id) {
        const existing = foundry.applications.instances.get(id);
        if (!existing) return false;

        const states = foundry.applications.api.ApplicationV2.RENDER_STATES;
        if (existing.state === states.RENDERING || existing.state === states.CLOSING) return true;
        if (!existing.rendered) return false;

        if (existing.minimized) existing.maximize().then(() => existing.bringToFront());
        else existing.bringToFront();
        return true;
    }

    static async open({
        actors = [],
        defaultSource = null,
        entryFilter = null,
        title = "dsk.QUERIES.COMMANDS.addActor",
        header = "",
        callback,
        selectionMode = "multiple",
        selectionBudget,
        selectionPerActorMax,
        showSourceToggle = false,
        id = undefined,
        onRender = null,
    } = {}) {
        if (id && ActorPickerDialog.focusExisting(id)) return;

        const countedConfig = ActorPickerCounted.normalizeConfig({ selectionBudget, selectionPerActorMax, selectionMode });
        if (ActorPickerCounted.isCountedIntent({ selectionBudget, selectionMode }) && !countedConfig.ok) {
            ui.notifications.warn("dsk.QUERIES.ACTORSOURCE.countedInvalid", { localize: true });
            return;
        }
        const counted = countedConfig.counted === true;
        if (counted) selectionMode = "counted";

        let actorSources = [];
        if (showSourceToggle) {
            const built = this.buildInitialEntries({ defaultSource, entryFilter, counted });
            actorSources = built.actorSources;
            if (actorSources.length <= 1) actorSources = [];
            if (!actors.length) actors = built.entries;
        }

        if (counted) {
            actors = actors.map((actor) => ({ ...actor, count: Number(actor.count) || 0, preselected: false }));
        }

        const content = await renderTemplate(this.TEMPLATE, {
            actors,
            header,
            selectionMode,
            counted,
            spent: 0,
            selectionBudget: counted ? countedConfig.budget : undefined,
            selectionPerActorMax: counted ? countedConfig.perActorMax : undefined,
            actorSources,
        });

        const dialogConfig = {
            window: { title, resizable: true },
            content,
            classes: ["dsk"],
            position: { width: 480 },
            buttons: [
                {
                    action: "confirm",
                    icon: "fa fa-check",
                    label: "dsk.yes",
                    default: true,
                    callback: (_event, button, dlg) => {
                        const form = button.form || dlg.form || dlg.element;
                        return this.confirmResult(form, callback);
                    },
                },
                {
                    action: "cancel",
                    icon: "fas fa-times",
                    label: "dsk.cancel",
                    callback: () => (callback ? undefined : []),
                },
            ],
        };
        if (id) dialogConfig.id = id;

        if (callback) {
            const dialog = new this(dialogConfig);
            dialog._entryFilter = entryFilter;
            dialog._onPickerRender = onRender;
            dialog._countedConfig = counted ? { budget: countedConfig.budget, perActorMax: countedConfig.perActorMax } : null;
            dialog.render(true);
            return;
        }

        return (await this.wait(dialogConfig)) ?? [];
    }
}
