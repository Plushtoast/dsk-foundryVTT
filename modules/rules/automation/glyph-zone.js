import LinkedTemplateDSK from "./linked-template.js"

export default class GlyphZoneDSK {
    static maxArea = 12
    static errors = {
        area: "Die Fläche darf höchstens 12 Quadratschritt groß sein.",
        template: "Die markierte Fläche konnte nicht angelegt werden."
    }

    static fits(length, width) {
        const a = Math.floor(Number(length) || 0)
        const b = Math.floor(Number(width) || 0)
        return a > 0 && b > 0 && a * b <= this.maxArea
    }

    static async choose(token, title) {
        if (!token || !canvas.scene) return null
        const choice = await foundry.applications.api.DialogV2.input({
            window: { title: title || "Fläche" },
            content: await foundry.applications.handlebars.renderTemplate("systems/dsk/templates/macros/gaben/glyphen-flaeche.hbs", {}),
            ok: { label: "dsk.ok" }
        })
        if (!choice) return null
        const { notifications } = ui
        if (!this.fits(choice.length, choice.width)) {
            notifications.warn(this.errors.area)
            return null
        }
        const length = Math.floor(Number(choice.length))
        const width = Math.floor(Number(choice.width))
        const [template] = await canvas.scene.createEmbeddedDocuments("MeasuredTemplate", [{
            t: "rect",
            user: game.user.id,
            distance: length,
            width,
            direction: 0,
            x: token.center?.x ?? token.x,
            y: token.center?.y ?? token.y,
            fillColor: game.user.color || "#000000",
            hidden: false
        }])
        if (!template) {
            notifications.error(this.errors.template)
            return null
        }
        const confirmed = await foundry.applications.api.DialogV2.wait({
            window: { title: title || "Fläche" },
            content: `<div class="dsk dsk-macro"><p class="macro-note">Verschiebe die Fläche. Sie bleibt liegen, solange die Gabe wirkt.</p></div>`,
            buttons: [
                { action: "ok", label: "dsk.ok", default: true, callback: () => true },
                { action: "cancel", label: "dsk.cancel", callback: () => false }
            ],
            rejectClose: false
        })
        if (!confirmed) {
            await template.delete()
            return null
        }
        return { [LinkedTemplateDSK.flag]: { id: template.id, scene: template.parent?.id || canvas.scene.id } }
    }
}
