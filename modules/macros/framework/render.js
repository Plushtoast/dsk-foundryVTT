export default class MacroRender {
    static root = "systems/dsk/templates/macros"

    static render(path, data = {}) {
        return foundry.applications.handlebars.renderTemplate(`${this.root}/${path}`, data)
    }
}
