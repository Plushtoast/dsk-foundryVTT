import DSKPayment from '../rules/payment/payment.js'
import DiceDSK from '../dice/dice-dsk.js';
import DSKChatAutoCompletion from '../applications/sidebar/chat_autocompletion.js';
import DSKChatListeners from '../applications/sidebar/chat_listeners.js';
import DSKUtility from '../helpers/utility-dsk.js';
import DSKStatusEffects from '../documents/active-effect/status_effects.js';
import DialogReactDSK from '../applications/apps/dialogs/dialog-react.js';
import ChatCardBump from '../applications/sidebar/chat-card-bump.js';
import RequestRoll from '../rules/queries/request-roll.js';
const { getProperty } = foundry.utils

export function initChatlogHooks() {
    Hooks.on('renderChatLog', (log, html, data) => {
        html = $(html);
        DiceDSK.chatListeners(html);
        DSKPayment.chatListeners(html);
        game.dsk.autoComplete = new DSKChatAutoCompletion();
        Hooks.call("startDSKChatAutoCompletion", game.dsk.autoComplete);
        game.dsk.autoComplete.chatListeners(html);
        DSKChatListeners.chatListeners(html);
    });

    Hooks.on('renderChatInput', applyNotificationListeners);

    function applyNotificationListeners(app, html, context) {
        const inputRoot = html?.['#chat-message'];
        if (inputRoot && game.dsk.autoComplete) game.dsk.autoComplete.chatListeners($(inputRoot));

        if (context.previousParent.id != 'chat-notifications') return;

        const chatNotifications = $(context.previousParent);

        DiceDSK.chatListeners(chatNotifications);
        DSKPayment.chatListeners(chatNotifications);
        DSKChatListeners.chatListeners(chatNotifications);

        Hooks.call('dskApplyNotificationListeners', chatNotifications);
    }

    Hooks.on('chatInput', (event, inputOptions) => {
        return game.dsk.autoComplete._navigateQuickFind(event);
    })

    Hooks.on("renderChatMessageHTML", (app, html, msg) => {
        html = $(html);
        if (!game.user.isGM) {
            html.find(".chat-button-gm").remove();
            let actor;
            const reaction = html.find(".chat-button-target");
            if (reaction.length) {
                actor = DialogReactDSK.getTargetActor(msg.message);
                if (actor && actor.actor && !actor.actor.isOwner) reaction.remove();
            }

            const speaker = DSKUtility.getSpeaker(msg.message.speaker);
            if (speaker && !speaker.isOwner) {
                html.find(".selfButton").remove();
                html.find('.d20').attr('data-tooltip', '');
            }

            const onlyTarget = html.find(".onlyTarget");
            if (onlyTarget.length) {
                actor = DSKUtility.getSpeaker({
                    token: onlyTarget.attr("data-token"),
                    actor: onlyTarget.attr("data-actor"),
                    scene: canvas.scene ? canvas.scene.id : null
                });
                if (actor && !actor.isOwner) onlyTarget.remove();
            }

            html.find(".hideData").remove();
            const hiddenForMe = getProperty(msg.message, `flags.dsk.userHidden.${game.user.id}`);
            if (hiddenForMe) { html.find(".payButton").remove(); }
        } else {
            html.find(".chat-button-player").remove();
        }
        if (game.settings.get("dsk", "expandChatModifierlist")) {
            html.find('.expand-mods i').toggleClass("fa-minus fa-plus");
            html.find('.expand-mods + ul').css({ "display": "block" });
        }
        DSKStatusEffects.bindButtons(html);
        RequestRoll.handleRenderMessage(msg, html);
    });

    Hooks.on("preUpdateChatMessage", (message, changed) => {
        ChatCardBump.onPreUpdate(message, changed);
    });

    Hooks.on("updateChatMessage", (message, changed) => {
        ChatCardBump.onUpdate(message, changed);
        if (getProperty(changed, "flags.data.healApplied")) {
            RequestRoll.refreshForRollMessage(message.id);
        }
    });

    Hooks.on("chatMessage", (html, content, msg) => {
        let cmd = content.match(/^\/(pay|getPaid|help$|conditions$|tables)/)
        cmd = cmd ? cmd[0] : ""
        switch (cmd) {
            case "/pay":
                if (game.user.isGM)
                    DSKPayment.createPayChatMessage(content)
                else
                    DSKPayment.payMoney(DSKUtility.getSpeaker(msg.speaker), content)
                return false
            case "/getPaid":
                if (game.user.isGM)
                    DSKPayment.createGetPaidChatMessage(content)
                else
                    DSKPayment.getMoney(DSKUtility.getSpeaker(msg.speaker), content)
                return false
            case "/help":
                DSKChatListeners.getHelp()
                return false
            case "/conditions":
                DSKChatListeners.showConditions()
                return false
            case "/tables":
                DSKChatListeners.showTables()
                return false
        }
    })
}
