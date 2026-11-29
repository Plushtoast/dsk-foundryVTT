export default class MacroRegistry {
    static errors = {
        missing: "Für diese Gabe ist keine Wirkung hinterlegt."
    }

    static byName = new Map()
    static byId = new Map()
    static flag = {
        scope: "dsk",
        ability: "abilityMacro"
    }

    static key(value) {
        return String(value ?? "").slugify({ strict: true })
    }

    static register(macro) {
        if (!macro?.id || !macro?.name || typeof macro.run !== "function") return
        this.byId.set(macro.id, macro)
        this.byName.set(this.key(macro.name), macro)
    }

    static find(nameOrId) {
        if (!nameOrId) return null
        return this.byId.get(nameOrId) || this.byName.get(this.key(nameOrId)) || null
    }
}
