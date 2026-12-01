import DSK from "../../config/config-dsk.js"
import DiceDSK from "../../dice/dice-dsk.js"
import DSKUtility from "../../helpers/utility-dsk.js"
import SturzDSK from "../../macros/framework/sturz.js"

const { renderTemplate } = foundry.applications.handlebars

export default class FallingDamageDSK {
    static key = "system.fallingHeightReduction"
    static dialog = "systems/dsk/templates/dialog/fallingdamage-dialog.hbs"
    static card = "systems/dsk/templates/chat/roll/fallingdamage-card.hbs"

    static async setup(actor, tokenId) {
        if (!actor) return null
        const reduction = SturzDSK.heightReduction(actor)
        const choice = await foundry.applications.api.DialogV2.input({
            window: { title: "dsk.fallingDamage" },
            position: { width: 480 },
            content: await renderTemplate(this.dialog, {
                height: Math.max(reduction, 2),
                reduction,
                groundOptions: DSK.fallingGroundOptions
            }),
            ok: { label: "dsk.ok" }
        })
        if (!choice) return null

        const height = Math.max(0, Math.floor(Number(choice.height) || 0))
        const ground = SturzDSK.ground(choice.ground)
        const controlled = Boolean(choice.controlled)
        const quality = await this.#probe(actor, tokenId)
        if (quality == null) return null

        const parts = SturzDSK.parts({ height, reduction, ground, quality, controlled })
        const formula = parts.dice > 0 ? `${parts.dice}d6` : "0"
        const roll = await new Roll(formula).evaluate()
        await DiceDSK.showDiceSoNice(roll, game.settings.get("core", "messageMode"))
        const damage = SturzDSK.total(roll.total, parts)
        const content = await renderTemplate(this.card, {
            height,
            reduction,
            effective: parts.effective,
            dice: parts.dice,
            faces: roll.terms?.flatMap(term => term.results?.map(result => result.result) || []) || [],
            ground: parts.ground,
            skill: parts.skill,
            jump: parts.jump,
            quality,
            damage
        })
        const speaker = ChatMessage.getSpeaker({ actor, token: tokenId ? canvas.tokens?.get(tokenId)?.document : actor.token })
        return ChatMessage.create({
            ...DSKUtility.chatDataSetup(content),
            speaker,
            flags: { dsk: { fallingDamage: damage } }
        })
    }

    static async apply(event) {
        const message = game.messages.get(event.currentTarget.closest(".message")?.dataset.messageId)
        if (!message || message.getFlag("dsk", "fallingApplied")) return
        const actor = DSKUtility.getSpeaker(message.speaker)
        if (!actor?.isOwner) return ui.notifications.error("dsk.DSKError.DamagePermission", { localize: true })
        const amount = Number(message.getFlag("dsk", "fallingDamage")) || 0
        await actor.applyDamage(amount)
        await message.setFlag("dsk", "fallingApplied", true)
        const mark = document.createElement("i")
        mark.className = "fas fa-check"
        event.currentTarget.replaceWith(mark)
    }

    static async #probe(actor, tokenId) {
        const skill = actor.items.find(item => item.type === "skill" && item.name === _loc("dsk.LocalizedIDs.bodyControl"))
        if (!skill) return 0
        let setupData
        try {
            setupData = await actor.setupSkill(skill, { subtitle: ` (${_loc("dsk.fallingDamage")})` }, tokenId)
        } catch {
            return null
        }
        if (!setupData?.testData) return null
        setupData.testData.opposable = false
        const rolled = await actor.basicTest(setupData)
        if (!(rolled?.result?.successLevel > 0)) return 0
        return Math.max(0, Math.floor(Number(rolled.result.qualityStep) || 0))
    }
}
