import { showPopout } from "./chat/image-popout.js"
import DSKChatAutoCompletion from "./chat_autocompletion.js"
import DSK from "../../config/config-dsk.js"
import DSKUtility from "../../helpers/utility-dsk.js"
import { showPatchViewer } from "../../helpers/maintenance/migrator.js"
import RuleChaos from "../../rules/rule_chaos.js"
import FallingDamageDSK from "../../rules/automation/falling-damage.js"
import DSKPayment from "../../rules/payment/payment.js"
import RequestRoll from "../../rules/queries/request-roll.js"
const { duplicate } = foundry.utils
const { renderTemplate } = foundry.applications.handlebars;

export default class DSKChatListeners {
    static chatListeners(html) {
        html.on('click', '.openJournalBrowser', () => game.dsk.apps.journalBrowser.render(true))
        DSKChatListeners.attachHelpButton(html)
        html.on('click', '.showPatchViewer', () => showPatchViewer())
        html.on('click', '.functionswitch', (ev) => RuleChaos[ev.currentTarget.dataset.function](ev))
        html.on('click', '.panToToken', ev => DSKChatListeners.panToToken(ev))
        html.on('click', '.popoutImage', ev => showPopout(ev))
        html.on('click', '.applyFallingDamage', ev => FallingDamageDSK.apply(ev))
    }

    static attachHelpButton(html) {
        const root = html?.jquery ? html[0] : html
        const controls = root?.querySelector?.(".control-buttons")
            ?? document.querySelector("#chat-controls .control-buttons")
        if (!controls) return

        if (!controls.querySelector(".dsk-chat-help")) {
            const helpButton = document.createElement("button")
            helpButton.type = "button"
            helpButton.className = "ui-control icon fas fa-question dsk-chat-help"
            helpButton.dataset.tooltip = "dsk.HELP.showHelp"
            helpButton.setAttribute("aria-label", _loc("dsk.HELP.showHelp"))
            controls.prepend(helpButton)
        }

        if (controls.dataset.dskHelpMenu) return
        controls.dataset.dskHelpMenu = "1"
        const menuRoot = controls.closest("#chat-controls") ?? controls
        new foundry.applications.ux.ContextMenu(menuRoot, ".dsk-chat-help", [], {
            eventName: "click",
            onOpen: () => DSKChatListeners.onHelpContextMenu(),
            jQuery: false,
            fixed: true,
        })
    }

    static onHelpContextMenu() {
        ui.context.menuItems = [
            { label: _loc("dsk.HELP.showHelp"), icon: "fas fa-question", onClick: () => DSKChatListeners.getHelp() },
            game.user.isGM ? { label: _loc("dsk.HELP.pay"), icon: "fas fa-coins", onClick: () => DSKChatListeners.openPaymentDialog("pay") } : null,
            game.user.isGM ? { label: _loc("dsk.HELP.getPaid"), icon: "fas fa-hand-holding-usd", onClick: () => DSKChatListeners.openPaymentDialog("getPaid") } : null,
            { label: _loc("dsk.HELP.quickAbility"), icon: "fas fa-bolt", onClick: () => DSKChatListeners.openQuickAbilityDialog() },
            { label: _loc("dsk.HELP.conditions"), icon: "fas fa-biohazard", onClick: () => DSKChatListeners.showConditions() },
            { label: _loc("dsk.HELP.tables"), icon: "fas fa-table", onClick: () => DSKChatListeners.showTables() },
            { label: _loc("dsk.HELP.request"), icon: "fas fa-dice", onClick: () => DSKChatListeners.openRequestDialog() },
            { label: _loc("dsk.HELP.twoD20Check"), icon: "fas fa-dice-d20", onClick: () => DSKChatListeners.openTwoD20Dialog() },
        ].filter(Boolean)
    }

    static async panToToken(ev) {
        const token = await fromUuid(ev.currentTarget.dataset.uuid)
        if (!token) return

        canvas.animatePan({ x: token.x, y: token.y });

        if (!token.isOwner) return

        token.object.control({ releaseOthers: true });
    }

    static postStatus(id) {
        let effect = CONFIG.statusEffects[id]
        let msg = `<h2><a class="chat-condition chatButton" data-id="${id}"><img class="sender-image" style="background-color:black;margin-right: 8px;" src="${effect.img}"/>${_loc(effect.name)}</h2></a><p>${_loc(effect.description)}</p>`
        ChatMessage.create(DSKUtility.chatDataSetup(msg, "roll"))
    }

    static getHelp() {
        let msg = DSK.helpContent.map(x => `<h2>${_loc(`dsk.HELP.${x.name}`)}</h2>
            <p><b>${_loc("dsk.HELP.command")}</b>: ${x.command}</p>
            <p><b>${_loc("dsk.HELP.example")}</b>: ${x.example}</p>
            <p><b>${_loc("dsk.description")}</b>: ${_loc(`dsk.HELP.descr${x.name}`)}`).join("") + `<br>
            <p>${_loc("dsk.HELP.default")}</p>`
        ChatMessage.create(DSKUtility.chatDataSetup(msg, "roll"))
    }

    static showConditions() {
        let effects = duplicate(Object.values(CONFIG.statusEffects)).map(x => {
            x.name = _loc(x.name)
            return x
        }).sort((a, b) => { return a.name.localeCompare(b.name) })
        let msg = effects.map(x => `<a class="chat-condition chatButton" data-id="${x.id}"><img src="${x.img}"/>${x.name}</a>`).join(" ")
        ChatMessage.create(DSKUtility.chatDataSetup(msg, "roll"))
    }

    static async check3D20(target, skill, options = {}) {
        let attrs = 12
        if (target) {
            target = target.get(0)
            skill = await DSKUtility.skillByName(target.textContent)
            if (target.dataset.attrs) attrs = target.dataset.attrs.split("|")
        } else if (skill) {
            skill = await DSKUtility.skillByName(skill)
        }
        if (skill) skill = skill.toObject()

        if (!skill) {
            skill = {
                name: "2d20",
                type: "skill",
                system: {
                    "level": 0,
                    "characteristic1": "mu",
                    "characteristic2": "kl",
                    "encumbers": "no"
                }
            }
        }

        const actor = await DSKUtility.emptyActor(attrs)
        actor.setupSkill(skill, options, "emptyActor").then(setupData => {
            actor.basicTest(setupData)
        })
    }

    static async showTables() {
        const msg = await renderTemplate('systems/dsk/templates/tables/systemtables.hbs', { tables: DSK.systemTables })
        ChatMessage.create(DSKUtility.chatDataSetup(msg, "roll"))
    }

    static plainChatText(content) {
        const raw = String(content ?? "").trim()
        if (!raw.includes("<")) return raw.replace(/\u00a0/g, " ")

        const template = document.createElement("template")
        template.innerHTML = raw.replace(/<br\b[^>]*>/gi, "\n")
        return (template.content.textContent || "").replace(/\u00a0/g, " ").trim()
    }

    static splitCommandModifier(args) {
        const match = String(args || "").match(/^(.*?)(?:\s+([+-]?\d+))?$/)
        return {
            name: (match?.[1] || "").trim(),
            modifier: match?.[2] ? Number(match[2]) : 0,
        }
    }

    static tryHandleChatCommand(content, msg) {
        const text = DSKChatListeners.plainChatText(content)
        const match = text.match(/^\/([^\s]+)(?:\s+([\s\S]*))?$/)
        if (!match) return false

        const cmd = match[1].toLowerCase()
        const args = (match[2] || "").trim()

        switch (cmd) {
            case "pay":
                DSKChatListeners.payFromCommand("pay", args || text, msg)
                return true
            case "getpaid":
                DSKChatListeners.payFromCommand("getPaid", args || text, msg)
                return true
            case "help":
                DSKChatListeners.getHelp()
                return true
            case "conditions":
                DSKChatListeners.showConditions()
                return true
            case "tables":
                void DSKChatListeners.showTables()
                return true
            case "rq":
                void DSKChatListeners.executeRequestCommand(args)
                return true
            case "ch":
                void DSKChatListeners.executeCheckCommand(args)
                return true
            case "sk":
                void DSKChatListeners.executeSkillCommand(args)
                return true
            case "at":
                DSKChatListeners.executeQuickCommand("AT", args)
                return true
            case "ah":
                DSKChatListeners.executeQuickCommand("SP", args)
                return true
            default:
                return false
        }
    }

    static payFromCommand(mode, moneyString, msg) {
        if (game.user.isGM) {
            if (mode === "pay") DSKPayment.createPayChatMessage(moneyString)
            else DSKPayment.createGetPaidChatMessage(moneyString)
            return
        }

        const actor = DSKUtility.getSpeaker(msg.speaker)
        if (mode === "pay") DSKPayment.payMoney(actor, moneyString)
        else DSKPayment.getMoney(actor, moneyString)
    }

    static executeRequestCommand(args) {
        const { name, modifier } = DSKChatListeners.splitCommandModifier(args)
        if (!name) return DSKChatListeners.openRequestDialog()
        return RequestRoll.requestRoll(name, modifier)
    }

    static executeCheckCommand(args) {
        const { name, modifier } = DSKChatListeners.splitCommandModifier(args)
        if (!name) return DSKChatListeners.openTwoD20Dialog()
        return DSKChatListeners.check3D20(undefined, name, { modifier })
    }

    static async executeSkillCommand(args) {
        const { name, modifier } = DSKChatListeners.splitCommandModifier(args)
        if (!name) return DSKChatListeners.openQuickAbilityDialog()

        const skills = await DSKChatAutoCompletion.loadSkills()
        const entry = skills.find(skill => skill.name === name)
        const { actor, tokenId } = DSKChatAutoCompletion._getActor()
        if (!actor) return
        DSKChatListeners.executeAbilityRoll(actor, name, entry?.type || "skill", tokenId, { modifier })
    }

    static executeQuickCommand(category, name) {
        if (!name) return

        const { actor, tokenId } = DSKChatAutoCompletion._getActor()
        if (!actor) return

        const autoComplete = game.dsk.autoComplete || new DSKChatAutoCompletion()
        const target = $("<li>").text(name)
        autoComplete[`_quick${category}`](target, actor, tokenId)
    }

    static focusDialog(id) {
        const existing = foundry.applications.instances.get(id)
        if (!existing) return false
        if (existing.rendered) {
            if (existing.minimized) existing.maximize().then(() => existing.bringToFront())
            else existing.bringToFront()
        }
        return true
    }

    static initHelpSelect(_event, dialog) {
        const select = dialog.element?.querySelector("select.select2")
        if (!select || select.dataset.select2Bound) return
        select.dataset.select2Bound = "1"
        $(select).select2({ width: "100%" })
    }

    static async openSkillDialog({ id, title, skills, allowGeneric = false, showModifier = false, selected = "" }) {
        if (DSKChatListeners.focusDialog(id)) return null

        const content = await renderTemplate("systems/dsk/templates/dialog/help-skill-dialog.hbs", {
            skills: skills.map(entry => ({ ...entry, selected: entry.name === selected })),
            allowGeneric,
            showModifier,
            modifier: 0,
        })

        const result = await foundry.applications.api.DialogV2.wait({
            id,
            classes: ["dsk"],
            window: { title },
            position: { width: 420 },
            content,
            rejectClose: false,
            render: DSKChatListeners.initHelpSelect,
            buttons: [
                {
                    action: "confirm",
                    icon: "fa fa-check",
                    label: "dsk.ok",
                    default: true,
                    callback: (_event, button) => {
                        const form = button.form
                        const name = form.querySelector('[name="skill"]')?.value || ""
                        const modifier = Number(form.querySelector('[name="modifier"]')?.value) || 0
                        const type = skills.find(entry => entry.name === name)?.type || "skill"
                        return { name, type, modifier }
                    },
                },
                {
                    action: "cancel",
                    icon: "fas fa-times",
                    label: "dsk.cancel",
                    callback: () => null,
                },
            ],
        })

        if (!result || typeof result !== "object") return null
        if (!allowGeneric && !result.name) return null
        return result
    }

    static async openPaymentDialog(mode) {
        if (!game.user.isGM) return

        const id = mode === "pay" ? "dsk-help-pay" : "dsk-help-get-paid"
        if (DSKChatListeners.focusDialog(id)) return

        const content = await renderTemplate("systems/dsk/templates/dialog/help-payment-dialog.hbs", { amount: "" })
        const result = await foundry.applications.api.DialogV2.wait({
            id,
            classes: ["dsk"],
            window: { title: `dsk.HELP.${mode}` },
            position: { width: 360 },
            content,
            rejectClose: false,
            buttons: [
                {
                    action: "confirm",
                    icon: "fa fa-check",
                    label: mode === "pay" ? "dsk.PAYMENT.payButton" : "dsk.PAYMENT.getPaidButton",
                    default: true,
                    callback: (_event, button) => button.form.querySelector('[name="amount"]')?.value || "",
                },
                {
                    action: "cancel",
                    icon: "fas fa-times",
                    label: "dsk.cancel",
                    callback: () => null,
                },
            ],
        })

        if (!result) return
        if (mode === "pay") DSKPayment.createPayChatMessage(result)
        else DSKPayment.createGetPaidChatMessage(result)
    }

    static async openQuickAbilityDialog() {
        const skills = await DSKChatAutoCompletion.loadSkills()
        const result = await DSKChatListeners.openSkillDialog({
            id: "dsk-help-quick",
            title: "dsk.HELP.quickAbility",
            skills,
            showModifier: true,
        })
        if (!result) return

        const { actor, tokenId } = DSKChatAutoCompletion._getActor()
        if (!actor) return
        DSKChatListeners.executeAbilityRoll(actor, result.name, result.type, tokenId, { modifier: result.modifier })
    }

    static executeAbilityRoll(actor, name, type, tokenId, options = {}) {
        const missing = () => ui.notifications.error(_loc("dsk.DSKError.notFound", {
            category: _loc(type === "attribute" ? "dsk.attributes" : type === "regeneration" ? "dsk.regenerate" : "dsk.skill"),
            name,
        }))

        switch (type) {
            case "skill": {
                const skill = actor.items.find(item => item.name === name && item.type === "skill")
                if (!skill) return missing()
                actor.setupSkill(skill, options, tokenId).then(setupData => actor.basicTest(setupData))
                break
            }
            case "attribute": {
                const characteristic = Object.keys(game.dsk.config.characteristics)
                    .find(key => _loc(game.dsk.config.characteristics[key]) === name)
                if (!characteristic) return missing()
                actor.setupCharacteristic(characteristic, options, tokenId).then(setupData => actor.basicTest(setupData))
                break
            }
            case "regeneration":
                actor.setupRegeneration("regenerate", options, tokenId).then(setupData => actor.basicTest(setupData))
                break
            default:
                missing()
        }
    }

    static async openRequestDialog() {
        if (game.user.isGM) return RequestRoll.requestRoll()

        const skills = await DSKChatAutoCompletion.loadSkills()
        const result = await DSKChatListeners.openSkillDialog({
            id: "dsk-help-request",
            title: "dsk.HELP.request",
            skills,
            showModifier: true,
        })
        if (!result) return
        return RequestRoll.rollLocal(result.type, result.name, result.modifier)
    }

    static async openTwoD20Dialog() {
        const skills = (await DSKChatAutoCompletion.loadSkills()).filter(entry => entry.type === "skill")
        const result = await DSKChatListeners.openSkillDialog({
            id: "dsk-help-2d20",
            title: "dsk.HELP.twoD20Check",
            skills,
            allowGeneric: true,
            showModifier: true,
        })
        if (!result) return
        return DSKChatListeners.check3D20(undefined, result.name || undefined, { modifier: result.modifier })
    }
}
