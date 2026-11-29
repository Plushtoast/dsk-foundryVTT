export default class MacroRender {
    static config = {
        root: "systems/dsk/templates/macros",
        partials: [
            "systems/dsk/templates/macros/parts/header.hbs",
            "systems/dsk/templates/macros/parts/details.hbs",
            "systems/dsk/templates/macros/parts/list.hbs",
        ],
    }

    static #ready = null

    static ensure() {
        this.#ready ??= foundry.applications.handlebars.loadTemplates(this.config.partials)
        return this.#ready
    }

    static async render(path, data = {}) {
        await this.ensure()
        return foundry.applications.handlebars.renderTemplate(`${this.config.root}/${path}`, data)
    }
}
