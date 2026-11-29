import { DefaultAppv2 } from "../../api/baseapp.js";

export class SelectTradefriendDialog extends DefaultAppv2 {
    static DEFAULT_OPTIONS = {
        window: {
            title: 'dsk.DIALOG.setTargetToUser',
            resizable: true,
        },
        position: {
            width: 400,
        },
        actions: {
            select: this.setTargetToUser,
        },
    };

    static PARTS = {
        main: {
            template: 'systems/dsk/templates/dialog/selectTradeFriend.hbs',
        },
    };

    static async getDialog(actor) {
        const users = await game.dsk.apps.gameMasterMenu?.getTrackedHeros();

        if (!users) return ui.notifications.warn("The required functionality is not yet available.");

        const dialog = new SelectTradefriendDialog();
        dialog.actor = actor;
        return dialog;
    }

    async _prepareContext(_options) {
        const data = await super._prepareContext(_options);
        data.users = await game.dsk.apps.gameMasterMenu?.getTrackedHeros();
        return data;
    }

    static setTargetToUser(ev, target) {
        this.actor.setTradeFriend({ _id: target.dataset.id });
        this.close();
    }
}
