/** Pure actor-picker filters. Safe to import from node --test. */

export const ACTOR_SOURCES = Object.freeze({
    heroes: "heroes",
    scene: "scene",
    assigned: "assigned",
});

const ONLINE_PRESELECT = new Set([ACTOR_SOURCES.heroes, ACTOR_SOURCES.scene]);

export function withSourcePreselection(entries, source) {
    const onlineOnly = ONLINE_PRESELECT.has(source);
    return entries.map((entry) => ({
        ...entry,
        preselected: onlineOnly ? !!entry.hasOnlinePlayer : true,
    }));
}

/** A scene token is listed when it has an actor and the viewer is allowed to see it. */
export function visibleSceneToken(token, { isGM = false } = {}) {
    if (!token?.actor) return false;
    if (!isGM && token.hidden && !token.isOwner) return false;
    return true;
}

export function uniqueById(documents) {
    const seen = new Set();
    const result = [];
    for (const document of documents) {
        if (!document?.id || seen.has(document.id)) continue;
        seen.add(document.id);
        result.push(document);
    }
    return result;
}
