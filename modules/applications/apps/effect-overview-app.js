import EffectOverviewDSK from "./effect-overview.js"

const { Hooks } = foundry.helpers

export default class EffectOverviewApp extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2) {
    static DEFAULT_OPTIONS = {
        id: "dsk-effect-overview",
        classes: ["dsk", "effect-overview"],
        position: { width: 720, height: 640 },
        window: { title: "dsk.EFFECTOVERVIEW.title", resizable: true },
        actions: {
            editActor: this.#editActor,
            editEffect: this.#editEffect,
            deleteEffect: this.#deleteEffect,
            deleteGroup: this.#deleteGroup,
            setLevel: this.#setLevel
        }
    }

    static PARTS = {
        main: {
            template: "systems/dsk/templates/apps/effect-overview.hbs",
            templates: ["systems/dsk/templates/apps/effect-overview-row.hbs"],
            scrollable: [""]
        }
    }

    #hooks = []
    #openTokens = new Set()
    #openHidden = new Set()
    groups = []

    static staticLaunch() {
        if (!game.user?.isGM) return ui.notifications.warn(EffectOverviewDSK.errors.gm, { localize: true })
        const existing = foundry.applications.instances.get(this.DEFAULT_OPTIONS.id)
        if (existing?.rendered) {
            if (existing.minimized) existing.maximize().then(() => existing.bringToFront())
            else existing.bringToFront()
            return
        }
        return new this().render(true)
    }

    async _onFirstRender(context, options) {
        await super._onFirstRender(context, options)
        const names = ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect", "createToken", "deleteToken", "updateToken"]
        this.#hooks = names.map(name => ({ name, id: Hooks.on(name, () => this.render(true)) }))
    }

    async _onClose(options) {
        for (const hook of this.#hooks) Hooks.off(hook.name, hook.id)
        this.#hooks = []
        return super._onClose(options)
    }

    async _onRender(context, options) {
        await super._onRender(context, options)
        for (const details of this.element.querySelectorAll("details[data-token-id]")) {
            details.addEventListener("toggle", () => {
                const id = details.dataset.tokenId
                const open = details.classList.contains("is-hidden") ? this.#openHidden : this.#openTokens
                if (details.open) open.add(id)
                else open.delete(id)
            })
        }
        for (const input of this.element.querySelectorAll("[data-level-input]")) {
            input.addEventListener("change", event => EffectOverviewApp.#setLevel.call(this, event, input))
        }
    }

    async _prepareContext() {
        const collected = this.#collect()
        const { tokens, groups } = EffectOverviewDSK.arrange(collected)
        this.groups = groups
        for (const token of tokens) {
            token.open = this.#openTokens.has(token.tokenId)
            token.hiddenOpen = this.#openHidden.has(token.tokenId)
            token.count = this.#count(token)
            for (const effect of [...token.effects, ...token.hidden]) {
                effect.description = effect.description ? _loc(effect.description) : _loc("dsk.EFFECTOVERVIEW.noDescription")
                effect.groupLabel = effect.groupId ? _loc("dsk.EFFECTOVERVIEW.group", { count: effect.groupSize }) : ""
            }
        }
        return {
            tokens,
            hint: _loc("dsk.EFFECTOVERVIEW.hint"),
            empty: _loc("dsk.EFFECTOVERVIEW.empty"),
            noneActive: _loc("dsk.EFFECTOVERVIEW.noneActive"),
            hiddenTitle: _loc("dsk.EFFECTOVERVIEW.hiddenTitle"),
            hiddenHint: _loc("dsk.EFFECTOVERVIEW.hiddenHint")
        }
    }

    #collect() {
        const raw = []
        for (const token of canvas.tokens?.placeables || []) {
            const actor = token.actor
            if (!actor) continue
            const actorImg = token.document?.texture?.src || actor.img || "icons/svg/mystery-man.svg"
            const actorName = token.document?.name || actor.name
            for (const effect of actor.effects) {
                const flags = effect.flags?.dsk || {}
                raw.push({
                    tokenId: token.id,
                    actorId: actor.id,
                    actorName,
                    actorImg,
                    effectId: effect.id,
                    name: effect.name || _loc("dsk.EFFECTOVERVIEW.unnamed"),
                    icon: effect.img || "icons/svg/aura.svg",
                    createdTime: effect._stats?.createdTime || effect.duration?.startTime || 0,
                    hidden: Boolean(effect.disabled),
                    leveled: typeof flags.value === "number",
                    level: typeof flags.value === "number" ? flags.value : "",
                    max: flags.max,
                    description: effect.description || flags.description || ""
                })
            }
        }
        return raw
    }

    #count(token) {
        const active = token.effects.length
        const hidden = token.hidden.length
        if (hidden) return `${_loc("dsk.EFFECTOVERVIEW.active", { count: active })}, ${_loc("dsk.EFFECTOVERVIEW.hidden", { count: hidden })}`
        if (active === 1) return _loc("dsk.EFFECTOVERVIEW.effect")
        return _loc("dsk.EFFECTOVERVIEW.effects", { count: active })
    }

    #effect(target) {
        return canvas.tokens.get(target.dataset.tokenId)?.actor?.effects.get(target.dataset.effectId) || null
    }

    static async #editActor(event, target) {
        event.preventDefault()
        event.stopPropagation()
        const token = canvas.tokens.get(target.dataset.tokenId)
        return token?.actor?.sheet.render(true, { token: token.document })
    }

    static async #editEffect(event, target) {
        event.preventDefault()
        event.stopPropagation()
        return this.#effect(target)?.sheet.render(true)
    }

    static async #deleteEffect(event, target) {
        event.preventDefault()
        event.stopPropagation()
        const effect = this.#effect(target)
        if (effect) await effect.delete()
    }

    static async #deleteGroup(event, target) {
        event.preventDefault()
        event.stopPropagation()
        const group = this.groups.find(entry => entry.id === target.dataset.groupId)
        for (const item of group?.items || []) {
            const effect = canvas.tokens.get(item.tokenId)?.actor?.effects.get(item.effectId)
            if (effect) await effect.delete()
        }
    }

    static async #setLevel(event, target) {
        event.preventDefault()
        event.stopPropagation()
        const effect = this.#effect(target)
        const flags = effect?.flags?.dsk
        if (!effect || typeof flags?.value !== "number") return
        const step = target.dataset.step
        const delta = step != null && step !== "" ? Number(step) : Number(target.value) - Number(flags.value)
        const next = EffectOverviewDSK.step(flags, delta)
        const same = EffectOverviewDSK.step(flags, 0)
        if (next.manual === same.manual && next.auto === same.auto && next.value === same.value) return
        if (next.auto < 1 && next.manual === 0) return effect.delete()
        return effect.update({
            "flags.dsk.manual": next.manual,
            "flags.dsk.auto": next.auto,
            "flags.dsk.value": next.value
        })
    }
}
