import EffektEndeDSK from "../macros/framework/effekt-ende.js"
import "../macros/gaben/index.js"
import MacroRegistry from "../macros/registry.js"

export function setupAbilityMacros() {
    EffektEndeDSK.init()
    const flag = MacroRegistry.flag
    foundry.helpers.Hooks.on("postProcessDSKRoll", (chatOptions, testData) => {
        const source = testData?.preData?.source
        if (source?.type !== "ahnengabe" || !(testData.successLevel > 0)) return
        const macro = MacroRegistry.find(source.name)
        if (!macro) return
        chatOptions.flags = chatOptions.flags || {}
        chatOptions.flags[flag.scope] = chatOptions.flags[flag.scope] || {}
        chatOptions.flags[flag.scope][flag.ability] = macro.id
    })
}

export async function runAbilityMacro(messageId) {
    const message = game.messages.get(messageId)
    if (!message) return
    const flag = MacroRegistry.flag
    const macro = MacroRegistry.find(message.getFlag(flag.scope, flag.ability) || message.flags?.data?.[flag.ability])
    if (!macro) return ui.notifications.warn(MacroRegistry.errors.missing)

    const preData = message.flags?.data?.preData
    const testData = message.flags?.data?.postData
    const actor = foundry.documents.ChatMessage.implementation.getSpeakerActor(message.speaker) || canvas.tokens?.get(message.speaker?.token)?.actor || null
    const sourceName = preData?.source?.name
    const item = actor?.items?.get(preData?.source?._id)
        || actor?.items?.find(entry => entry.type === "ahnengabe" && MacroRegistry.key(entry.name) === MacroRegistry.key(sourceName))
        || null

    await macro.run({
        actor,
        item,
        testData,
        qs: Number(testData?.qualityStep) || 0
    })
}
