import { DSKDataModel } from '../../abstract.js';

const { FilePathField, SchemaField, StringField, TypedObjectField } = foundry.data.fields;
const { renderTemplate } = foundry.applications.handlebars;

function onUseActionField() {
    return new SchemaField({
        name: new StringField({ initial: '', label: 'dsk.SHEET.onUseActionName' }),
        img: new FilePathField({ initial: '', categories: ['IMAGE'], blank: true, label: 'dsk.SHEET.onUseActionImage' }),
        macro: new StringField({ initial: '' }),
    });
}

export default class OnUseTemplate extends DSKDataModel {
    static defineSchema() {
        return {
            onUseActions: new TypedObjectField(onUseActionField()),
        };
    }

    async addOnUseAction({ name = this.parent.name, img = this.parent.img, macro = '' } = {}) {
        const id = foundry.utils.randomID();
        await this.parent.update({
            [`system.onUseActions.${id}`]: { name, img, macro },
        });
        return id;
    }

    async removeOnUseAction(id) {
        if (!id) return;
        await this.parent.update({ [`system.onUseActions.-=${id}`]: null });
    }

    async updateOnUseAction(id, { name = this.parent.name, img = this.parent.img, macro = '' } = {}) {
        if (!id) return;
        await this.parent.update({
            [`system.onUseActions.${id}`]: { name, img, macro },
        });
    }

    async openOnUseActionDialog(action) {
        const content = await renderTemplate('systems/dsk/templates/dialog/on-use-action-edit.hbs', {
            action: action || { name: this.parent.name, img: this.parent.img, macro: '' },
        });
        return foundry.applications.api.DialogV2.input({
            window: {
                title: action?.id ? 'dsk.SHEET.editOnUseAction' : 'dsk.SHEET.addOnUseAction',
                resizable: true,
            },
            position: { width: 520 },
            content,
            ok: { label: action?.id ? 'dsk.ok' : 'dsk.SHEET.addOnUseAction' },
        });
    }
}
