import DSK from "../../config/config-dsk.js";
import { tinyNotification } from "./view_helper.js";

export async function increaseFontSize(element) {
    new FontPicker(element).render(true);
}

function setOuterFontSize(element) {
    const index = game.settings.get("dsk", "journalFontSizeIndex")
    const size = DSK.journalFontSizes[index - 1] || 14;
    tinyNotification(_loc('dsk.CHATNOTIFICATION.fontsize', { size }))
    element.css("fontSize", `${size}px`)
}

class FontPicker extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2) {
    static DEFAULT_OPTIONS = {
        window: {
            title: 'dsk.SHEET.increaseFontSize',
            icon: 'fas fa-arrows-up-down',
        },
        actions: {
            changeSize: this._changeSize,
        }
    }

    constructor(element) {
        super()
        this.connected_element = element;
    }

    static PARTS = {
        size: {
            template: 'systems/dsk/templates/dialog/fontSize.hbs',
        }
    }

    static async _changeSize(ev, target) {
        const newSize = target.dataset.size;

        if (newSize == "-1") {
            await game.settings.set('dsk', 'journalFontSizeIndex', 0);
            this.connected_element.css('fontSize', '');
            tinyNotification(_loc('dsk.CHATNOTIFICATION.fontsize', { size: 'Default ' }));
        } else {
            const newIndex = DSK.journalFontSizes.findIndex((x) => x == newSize);
            await game.settings.set('dsk', 'journalFontSizeIndex', newIndex);
            setOuterFontSize(this.connected_element);
        }
    }

    async _prepareContext(_options) {
        const data = await super._prepareContext(_options)
        data.fonts = DSK.journalFontSizes
        data.currentSize = game.settings.get('dsk', 'journalFontSizeIndex')
        return data
    }
}
