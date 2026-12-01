import DSKSystemConfiguration from "../../applications/apps/itemlibrary/systemConfiguration.js";
import DSKStatusEffects from "../../documents/active-effect/status_effects.js";
import { outsideAnchor, outsideDirection } from "./tooltip-direction.js";

/**
 * Item and condition hovers. The card is the library preview. A point outside
 * the sheet is the tooltip anchor, so Foundry places the card beside the window
 * rather than beside the row. Adapted from DSA5 GlobalToolTipHandler.
 */

export { outsideAnchor, outsideDirection };

function asHtml(tooltip) {
    if (!tooltip) return "";
    if (typeof tooltip === "string") return tooltip;
    if (tooltip instanceof HTMLElement) return tooltip.outerHTML;
    return tooltip[0]?.outerHTML || "";
}

function escapeText(value) {
    return foundry.utils.escapeHTML(String(value ?? ""));
}

function bodyHtml(description) {
    const html = String(description ?? "").trim();
    if (!html) return "";
    return html.startsWith("<") ? html : `<p>${escapeText(html)}</p>`;
}

export class SheetTooltip {
    static CSS = "itemLibraryTooltip";
    static #hover = null;
    static #anchor = null;

    static bind(root, actorOf) {
        if (!root || root.dataset.sheetTooltip === "1") return;
        root.dataset.sheetTooltip = "1";
        root.classList.add("tooltipConnector");
        root.addEventListener("pointerover", (event) => {
            const target = event.target?.closest?.(".gTooltip");
            if (!target || !root.contains(target) || target.contains(event.relatedTarget)) return;
            this.onEnter(target, actorOf());
        });
    }

    static release() {
        const manager = globalThis.game?.tooltip;
        this.#hover?.release?.();
        manager?.deactivate?.();
    }

    static async showItem(target, item) {
        if (!item || item.documentName === "JournalEntry") return;
        const hoverRoot = this.hoverRoot(target);
        const left = this.#trackLeave(hoverRoot);
        let tooltip = await item.toEmbed?.({}, { skipHeader: true });
        if (!tooltip) tooltip = await DSKSystemConfiguration.renderTooltip(item);
        const html = asHtml(tooltip);
        if (!html || (left() && !hoverRoot.matches(":hover")) || !hoverRoot.isConnected) return;
        this.showOutside(hoverRoot, this.frameOf(hoverRoot), html);
    }

    static async onEnter(target, actor) {
        const category = target.dataset.category;
        const hoverRoot = this.hoverRoot(target);
        const left = this.#trackLeave(hoverRoot);
        const html = category === "effect"
            ? this.#effectHtml(actor, target.dataset.id)
            : category === "item"
                ? await this.#itemHtml(actor, target.dataset.id)
                : "";
        if (!html || (left() && !hoverRoot.matches(":hover")) || !target.isConnected) return;
        this.showOutside(hoverRoot, this.frameOf(hoverRoot), html);
    }

    static hoverRoot(target) {
        return target.closest(".actor-equipment-item-wrapper, .row-section.skills, .browser-item, .item") || target;
    }

    static frameOf(target) {
        return target?.closest?.(".tooltipConnector, .application, .window-app") || null;
    }

    static showOutside(hoverRoot, panel, html) {
        const manager = game.tooltip;
        if (!manager) return;
        const frame = panel?.isConnected ? panel : this.frameOf(hoverRoot);
        const tooltipEl = manager.tooltip;
        if (tooltipEl) tooltipEl.style.pointerEvents = "none";
        const direction = frame
            ? outsideDirection(frame.getBoundingClientRect(), frame.ownerDocument.defaultView.innerWidth)
            : "RIGHT";
        const anchor = frame ? this.#placeAnchor(hoverRoot, frame, direction) : hoverRoot;
        manager.activate(anchor, { html, cssClass: this.CSS, direction });
        this.#keep(hoverRoot);
        if (tooltipEl) tooltipEl.style.pointerEvents = "none";
    }

    static #placeAnchor(hoverRoot, frame, direction) {
        const anchor = this.#anchorEl();
        const point = outsideAnchor(frame.getBoundingClientRect(), hoverRoot.getBoundingClientRect(), direction);
        anchor.style.left = `${point.left}px`;
        anchor.style.top = `${point.top}px`;
        return anchor;
    }

    static #anchorEl() {
        if (this.#anchor?.isConnected) return this.#anchor;
        const el = document.createElement("div");
        el.className = "dsk-tooltip-anchor";
        el.setAttribute("aria-hidden", "true");
        Object.assign(el.style, {
            position: "fixed",
            width: "1px",
            height: "1px",
            margin: "0",
            padding: "0",
            border: "0",
            pointerEvents: "none",
        });
        document.body.appendChild(el);
        this.#anchor = el;
        return el;
    }

    static async #itemHtml(actor, id) {
        const item = actor?.items?.get(id);
        if (!item) return "";
        let tooltip = await item.toEmbed?.({}, { skipHeader: true });
        if (!tooltip) tooltip = await DSKSystemConfiguration.renderTooltip(item);
        return asHtml(tooltip);
    }

    static #findEffect(actor, id) {
        if (!actor || !id) return null;
        const own = actor.effects?.get?.(id);
        if (own) return own;
        const applicable = actor.allApplicableEffects?.();
        if (!applicable) return null;
        for (const effect of applicable) {
            if (effect.id === id) return effect;
        }
        return null;
    }

    static #effectHtml(actor, id) {
        const effect = this.#findEffect(actor, id);
        const cfg = !effect && id ? globalThis.CONFIG?.statusEffects?.[id] : null;
        if (!effect && !cfg) return "";
        const name = effect ? effect.name : _loc(cfg.name);
        const description = effect ? effect.description : (cfg.description || cfg.name);
        const raw = description ? _loc(description) : "";
        let body = bodyHtml(raw);
        if (effect) {
            const sheet = {};
            DSKStatusEffects.enrichSheetEffect(sheet, effect);
            if (sheet.pips.length) {
                const pips = sheet.pips.map((pip) => `<small class="smallBoxItem flex0">${pip.content}</small>`).join("");
                body = `<small class="flexrow gap2px ellipsis">${pips}</small>${body}`;
            }
        }
        return `<div class="itemTooltip"><h1>${escapeText(name)}</h1>${body}</div>`;
    }

    static #trackLeave(target) {
        let left = false;
        const onLeave = () => { left = true; };
        target.addEventListener("pointerleave", onLeave, { once: true });
        return () => {
            target.removeEventListener("pointerleave", onLeave);
            return left;
        };
    }

    static #keep(hoverRoot) {
        this.#hover?.release?.();
        const manager = game.tooltip;
        if (!manager || !hoverRoot) return;
        const original = manager.deactivate;
        const tooltipEl = manager.tooltip;
        const release = () => {
            if (this.#hover?.release === release) this.#hover = null;
            if (manager.deactivate === wrapped) manager.deactivate = original;
            hoverRoot.removeEventListener("pointerleave", onLeave);
            if (tooltipEl?.style.pointerEvents === "none") tooltipEl.style.pointerEvents = "";
        };
        const onLeave = (event) => {
            if (event.relatedTarget && hoverRoot.contains(event.relatedTarget)) return;
            release();
            original.call(manager);
        };
        const wrapped = function deactivate() {
            if (hoverRoot.isConnected && hoverRoot.matches(":hover")) return;
            release();
            return original.call(this);
        };
        manager.deactivate = wrapped;
        hoverRoot.addEventListener("pointerleave", onLeave);
        this.#hover = { release };
    }
}
