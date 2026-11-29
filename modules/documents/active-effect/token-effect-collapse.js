/**
 * One token icon per condition. Plain objects only, so node tests need no Foundry.
 * Stackable conditions (a numeric flags.dsk.value) sum. On/off conditions stay one icon.
 * The first overlay stays the overlay. Later overlay marks stay ordinary icons.
 */

function statusesOf(effect) {
    const statuses = effect?.statuses;
    if (!statuses) return [];
    if (typeof statuses === "string") return [statuses];
    if (typeof statuses[Symbol.iterator] === "function") return [...statuses];
    return Object.keys(statuses);
}

function flag(effect, scope, key) {
    if (typeof effect?.getFlag === "function") return effect.getFlag(scope, key);
    return effect?.flags?.[scope]?.[key];
}

function isOverlay(effect) {
    return Boolean(flag(effect, "core", "overlay"));
}

function level(effect) {
    const raw = flag(effect, "dsk", "value");
    if (raw == null || raw === "") return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
}

function lookup(catalog, id) {
    if (!catalog) return null;
    if (Array.isArray(catalog)) return catalog.find((status) => status.id === id) || null;
    return catalog[id] || null;
}

function viewFrom(effect, statusId, catalog, value) {
    const cfg = lookup(catalog, statusId);
    const view = {
        img: cfg?.img || effect?.img,
        tint: effect?.tint,
        name: cfg?.name || effect?.name,
        overlay: isOverlay(effect),
        statusId,
    };
    if (value != null) view.value = value;
    return view;
}

function keepOneOverlay(views) {
    let taken = false;
    for (const view of views) {
        if (!view.overlay) continue;
        if (taken) view.overlay = false;
        else taken = true;
    }
    return views;
}

export function collapseTokenEffects(effects = [], actor, catalog) {
    const stacked = new Map();
    const booleans = new Map();
    const rest = [];

    for (const effect of effects) {
        const ids = statusesOf(effect);
        const value = level(effect);

        if (ids.length && value != null) {
            const statusId = ids[0];
            const current = stacked.get(statusId);
            if (current) {
                current.value += value;
                current.overlay ||= isOverlay(effect);
                continue;
            }
            stacked.set(statusId, viewFrom(effect, statusId, catalog, value));
            continue;
        }

        if (ids.length) {
            for (const statusId of ids) {
                const current = booleans.get(statusId);
                if (current) {
                    current.overlay ||= isOverlay(effect);
                    continue;
                }
                booleans.set(statusId, viewFrom(effect, statusId, catalog));
            }
            continue;
        }

        rest.push({
            img: effect?.img,
            tint: effect?.tint,
            name: effect?.name,
            overlay: isOverlay(effect),
            ...(value != null ? { value } : {}),
        });
    }

    const status = actor?.system?.status || {};
    for (const [statusId, raw] of Object.entries(status)) {
        const prepared = Number(raw) || 0;
        if (prepared <= 0 || stacked.has(statusId) || booleans.has(statusId)) continue;
        const cfg = lookup(catalog, statusId);
        if (!cfg) continue;
        stacked.set(statusId, {
            img: cfg.img,
            name: cfg.name,
            overlay: false,
            value: prepared,
            statusId,
        });
    }

    return keepOneOverlay([...stacked.values(), ...booleans.values(), ...rest]);
}
