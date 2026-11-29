/**
 * Inventory tab: category, sort, chips, search, and three views.
 * Pure helpers take plain objects so `node --test` can run them without Foundry.
 * Merchant and loot sheets are not in SHEET_TEMPLATES.
 */

const VIEW_MODES = ["list", "grid", "detailed"];
const SORTS = ["name", "weight", "type"];
const CHIPS = ["equipped", "useable", "hideEmpty"];

export default class InventorySheet {
    static SETTING = "inventoryBrowser";
    static VIEW_MODES = VIEW_MODES;
    static SORTS = SORTS;
    static CHIPS = CHIPS;
    static SHEET_TEMPLATES = new Set([
        "systems/dsk/templates/actors/actor-equipment.hbs",
        "systems/dsk/templates/actors/creature/creature-loot.hbs",
    ]);

    static defaultState() {
        return {
            category: "all",
            sort: "name",
            view: "list",
            equipped: false,
            useable: false,
            hideEmpty: true,
        };
    }

    static normalizeState(raw) {
        const base = this.defaultState();
        if (typeof raw === "string") {
            try { raw = JSON.parse(raw); } catch { raw = null; }
        }
        if (!raw || typeof raw !== "object") return base;
        return {
            category: typeof raw.category === "string" && raw.category ? raw.category : "all",
            sort: SORTS.includes(raw.sort) ? raw.sort : "name",
            view: VIEW_MODES.includes(raw.view) ? raw.view : "list",
            equipped: Boolean(raw.equipped),
            useable: Boolean(raw.useable),
            hideEmpty: raw.hideEmpty !== false,
        };
    }

    static appliesTo(sheet) {
        const template = sheet?.constructor?.PARTS?.inventory?.template;
        if (!this.SHEET_TEMPLATES.has(template)) return false;
        if (typeof sheet.merchantSheetActivated === "function" && sheet.merchantSheetActivated()) return false;
        return true;
    }

    static loadState() {
        try {
            return this.normalizeState(game.settings.get("dsk", this.SETTING));
        } catch {
            return this.defaultState();
        }
    }

    static async saveState(state) {
        const next = this.normalizeState(state);
        await game.settings.set("dsk", this.SETTING, next);
        return next;
    }

    static prepareForSheet(sheet, prepare, icons = {}) {
        if (!this.appliesTo(sheet) || !prepare?.inventory) return null;
        const query = sheet.searchFields?.gearSearch || "";
        const result = this.prepareInventory(prepare.inventory, sheet.inventoryBrowserState || this.loadState(), {
            query,
            containerId: sheet.inventoryContainerId || null,
            icons,
        });
        prepare.inventory = result.inventory;
        return result.ui;
    }

    /**
     * @param {object} inventory sections keyed the way ActorDSK.prepareItems builds them
     * @param {object} state persisted browser choices
     * @param {{ query?: string, containerId?: string|null, icons?: object }} [options]
     */
    static prepareInventory(inventory, state, options = {}) {
        const icons = options.icons || {};
        let normalized = this.normalizeState(state);
        let source = this.#cloneInventory(inventory);
        let container = null;

        if (options.containerId) {
            const found = this.#findItem(source, options.containerId);
            if (found) {
                const parentId = found.system?.parent_id || "";
                container = { id: found._id, name: found.name, parentId };
                source = this.#regroup(found.children || [], source);
            }
        }

        if (normalized.category !== "all" && !source[normalized.category]) {
            normalized = { ...normalized, category: "all" };
        }

        const query = String(options.query || "");
        for (const [key, section] of Object.entries(source)) {
            let items = this.#filterChips(section.items, normalized);
            items = this.#filterSearch(items, query);
            items = this.#decorate(items);
            section.items = this.sortItems(items, normalized.sort);
            section.hasItems = section.items.length > 0;
            section.show = this.#sectionVisible(key, section, normalized);
            section.label = section.label || `dsk.Equipment.${key}`;
            section.img = this.#icon(icons, key, section.dataType);
        }

        source = this.#orderSections(source, normalized.sort);
        return {
            inventory: source,
            ui: this.#ui(source, normalized, container, icons),
        };
    }

    static sortItems(items, sort) {
        const compare = this.#compare(sort);
        return [...(items || [])].sort(compare).map((item) => {
            if (!item.children?.length) return item;
            return { ...item, children: this.sortItems(item.children, sort) };
        });
    }

    static filterGearElement(root, query, test) {
        if (!root?.querySelectorAll) return;
        const rows = [...root.querySelectorAll(".item[data-item-id]")];
        const nests = [...root.querySelectorAll(".inventory-nested")];
        const sections = [...root.querySelectorAll("[data-inventory-section]")];

        if (!query) {
            for (const row of rows) row.hidden = false;
            for (const nest of nests) nest.hidden = nest.dataset.searchOpen !== "1";
            for (const section of sections) section.hidden = false;
            return;
        }

        for (const row of rows) {
            const name = row.dataset.name || row.querySelector('[data-action="itemEdit"]')?.textContent || "";
            row.dataset.nameMatch = test(name) ? "1" : "0";
            row.dataset.visible = "0";
        }

        for (const row of rows.reverse()) {
            const nest = [...row.children].find((el) => el.classList?.contains("inventory-nested"));
            const childVisible = Boolean(nest?.querySelector(".item[data-visible='1']"));
            const visible = row.dataset.nameMatch === "1" || childVisible;
            row.dataset.visible = visible ? "1" : "0";
            row.hidden = !visible;
            if (nest) nest.hidden = !childVisible;
        }

        for (const section of sections) {
            section.hidden = !section.querySelector(".item[data-visible='1']");
        }
    }

    static sectionKey(item) {
        if (item?.type === "equipment") return item.system?.category || "misc";
        if (item?.type === "meleeweapon") return "meleeweapons";
        if (item?.type === "rangeweapon") return "rangeweapons";
        return item?.type || "misc";
    }

    static glance(item) {
        const badges = [];
        const system = item?.system || {};
        if (system.tp) {
            badges.push({ text: String(system.tp), icon: "fas fa-burst", tooltip: "dsk.damage" });
        }
        if (item?.type === "armor" && system.rs != null && system.rs !== "") {
            badges.push({ text: String(system.rs), icon: "fas fa-shield-halved", tooltip: "dsk.protection" });
        }
        if (item?.type === "consumable" && system.quantity != null) {
            badges.push({ text: String(system.quantity), icon: "fas fa-flask", tooltip: "dsk.INVENTORY.uses" });
        }
        return badges;
    }

    static stage(sheet, patch) {
        const state = this.normalizeState({ ...(sheet?.inventoryBrowserState || this.loadState()), ...patch });
        if (sheet) sheet.inventoryBrowserState = state;
        return state;
    }

    static #ui(inventory, state, container, icons) {
        const cap = (id) => id.charAt(0).toUpperCase() + id.slice(1);
        return {
            ...state,
            container,
            tabs: this.#tabs(inventory, state.category, icons),
            sorts: SORTS.map((id) => ({
                id,
                active: state.sort === id,
                tooltip: `dsk.INVENTORY.sort${cap(id)}`,
                icon: id === "name" ? "fa-arrow-down-a-z" : id === "weight" ? "fa-weight-hanging" : "fa-layer-group",
            })),
            views: VIEW_MODES.map((id) => ({
                id,
                active: state.view === id,
                tooltip: `dsk.INVENTORY.view${cap(id)}`,
                icon: id === "list" ? "fa-list" : id === "grid" ? "fa-grip" : "fa-table-list",
            })),
            chips: [
                { id: "equipped", label: "dsk.INVENTORY.chipEquipped" },
                { id: "useable", label: "dsk.INVENTORY.chipUseable" },
                { id: "hideEmpty", label: "dsk.INVENTORY.chipHideEmpty" },
            ].map((chip) => ({ ...chip, active: Boolean(state[chip.id]) })),
        };
    }

    static #tabs(inventory, active, icons) {
        const tabs = [{
            key: "all",
            img: icons.all || icons.equipment || "",
            tooltip: "dsk.INVENTORY.all",
            active: active === "all",
        }];
        for (const [key, section] of Object.entries(inventory || {})) {
            if (!section?.hasItems && key !== active) continue;
            tabs.push({
                key,
                img: this.#icon(icons, key, section.dataType),
                tooltip: section.label || `dsk.Equipment.${key}`,
                active: active === key,
            });
        }
        return tabs;
    }

    static #icon(icons, key, dataType) {
        return icons?.[key] || icons?.[dataType] || icons?.equipment || "";
    }

    static #sectionVisible(key, section, state) {
        if (state.category !== "all") return state.category === key;
        if (key === "misc") return true;
        return state.hideEmpty ? section.hasItems : true;
    }

    static #cloneInventory(inventory) {
        const source = {};
        for (const [key, section] of Object.entries(inventory || {})) {
            source[key] = {
                ...section,
                items: (section?.items || []).map((item) => this.#cloneItem(item)),
            };
        }
        return source;
    }

    static #cloneItem(item) {
        const copy = { ...item };
        if (item.children?.length) copy.children = item.children.map((child) => this.#cloneItem(child));
        return copy;
    }

    static #findItem(inventory, id) {
        for (const section of Object.values(inventory || {})) {
            const found = this.#findInList(section?.items, id);
            if (found) return found;
        }
        return null;
    }

    static #findInList(items, id) {
        for (const item of items || []) {
            if (item._id === id) return item;
            const child = this.#findInList(item.children, id);
            if (child) return child;
        }
        return null;
    }

    static #regroup(items, template) {
        const out = {};
        for (const [key, section] of Object.entries(template || {})) {
            out[key] = { ...section, items: [], show: false, hasItems: false };
        }
        for (const item of items) {
            const key = this.sectionKey(item);
            if (!out[key]) out[key] = { items: [], show: false, dataType: item.type, label: `dsk.Equipment.${key}` };
            out[key].items.push(item);
        }
        return out;
    }

    static #filterChips(items, state) {
        if (!state.equipped && !state.useable) return items || [];
        const out = [];
        for (const item of items || []) {
            const children = item.children?.length ? this.#filterChips(item.children, state) : item.children;
            const self = this.#matchesChip(item, state);
            if (!self && !children?.length) continue;
            const next = children ? { ...item, children } : item;
            out.push(next);
        }
        return out;
    }

    static #matchesChip(item, state) {
        if (state.equipped && !item.toggleValue) return false;
        if (state.useable && !item.OnUseEffect) return false;
        return true;
    }

    static #filterSearch(items, query) {
        const needle = this.#clean(query);
        if (!needle) return items || [];
        const out = [];
        for (const item of items || []) {
            const matchedChildren = item.children?.length ? this.#filterSearch(item.children, query) : [];
            const self = this.#clean(item.name).includes(needle);
            if (!self && !matchedChildren.length) continue;
            if (!self) {
                out.push({ ...item, children: matchedChildren, searchOpen: true });
                continue;
            }
            const next = { ...item };
            if (matchedChildren.length) next.searchOpen = true;
            out.push(next);
        }
        return out;
    }

    static #decorate(items) {
        return (items || []).map((item) => {
            const next = {
                ...item,
                inventoryUsable: Boolean(item.OnUseEffect),
                inventoryGlance: this.glance(item),
                inventoryCategory: this.sectionKey(item),
            };
            if (item.children?.length) next.children = this.#decorate(item.children);
            return next;
        });
    }

    static #compare(sort) {
        const byName = (a, b) => String(a.name || "").localeCompare(String(b.name || ""));
        if (sort === "weight") {
            return (a, b) => this.#weight(a) - this.#weight(b) || byName(a, b);
        }
        if (sort === "type") {
            return (a, b) => this.sectionKey(a).localeCompare(this.sectionKey(b)) || byName(a, b);
        }
        return byName;
    }

    static #weight(item) {
        const prepared = Number(item?.system?.preparedWeight);
        if (Number.isFinite(prepared)) return prepared;
        return (Number(item?.system?.weight) || 0) * (Number(item?.system?.quantity) || 0);
    }

    static #orderSections(source, sort) {
        const keys = Object.keys(source);
        const rank = (key) => {
            const items = source[key]?.items || [];
            if (sort === "weight") {
                if (!items.length) return Number.POSITIVE_INFINITY;
                return Math.min(...items.map((item) => this.#weight(item)));
            }
            if (sort === "name") {
                const names = items.map((item) => String(item.name || ""));
                names.sort((a, b) => a.localeCompare(b));
                return names[0] || key;
            }
            return key;
        };
        keys.sort((a, b) => {
            const left = rank(a);
            const right = rank(b);
            if (typeof left === "number" && typeof right === "number") return left - right || a.localeCompare(b);
            return String(left).localeCompare(String(right)) || a.localeCompare(b);
        });
        const ordered = {};
        for (const key of keys) ordered[key] = source[key];
        return ordered;
    }

    static #clean(value) {
        return String(value || "").trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    }
}
