import MerchantSheetDSK from "../applications/sheets/actor/merchant-sheet.js"
import OnUseEffect from "../rules/automation/onUseEffects.js"
import DSKActiveEffectConfig from "../applications/sheets/active-effect/active_effect_config.js"
import { dropToGround } from "../helpers/item/item-drop.js"
import OpposedDSK from "../dice/opposed-dsk.js"
import DSKUtility from "../helpers/utility-dsk.js"
import QueryOrchestrator from "../rules/queries/query-orchestrator.js"
import RequestRoll from "../rules/queries/request-roll.js"

export function connectSocket() {
    game.socket.on("system.dsk", data => {
        switch (data.type) {
            case "hideDeletedSheet":
                let target = data.payload.target.token ? game.actors.tokens[data.payload.target.token] : game.actors.get(data.payload.target.actor)
                MerchantSheetDSK.hideDeletedSheet(target)
                break
            case "refreshSheets":
                for (let app of Object.values(ui.windows)) {
                    if (data.payload.sheets.find((x) => app?.options?.baseApplication == x.type && x.id == app.object?.id)) app.render(true)
                }
                for (let sheet of data.payload.sheets) {
                    if (!sheet.sheetId) continue
                    let app = foundry.applications.instances.get(sheet.sheetId)
                    if (app && app.rendered) {
                        app.render(true)
                    }
                }
                break
        }
    })
    if (!DSKUtility.isActiveGM()) return;

    game.socket.on("system.dsk", async (data) => {
        if (!DSKUtility.isActiveGM()) return

        switch (data.type) {
            case "target":
                {
                    let scene = game.scenes.get(data.payload.scene)
                    let token = new foundry.canvas.placeables.Token(scene.getEmbeddedDocument("Token", data.payload.target))
                    token.actor.update({
                        "flags.oppose": data.payload.opposeFlag
                    })
                }
                break
            case "addEffect":
                DSKActiveEffectConfig.applyEffect(data.payload.id, data.payload.mode, data.payload.actors)
                break
            case "hideQueryButton":
                OpposedDSK.hideReactionButton(data.payload.id)
                break
            case "updateDefenseCount":
                if (game.combat) game.combat.updateDefenseCount(data.payload.speaker)
                break
            case "updateMsg":
                game.messages.get(data.payload.id).update(data.payload.updateData)
                break
            case "queryResult":
                await QueryOrchestrator.handleResult(data.payload)
                break
            case "rollRequestRefresh":
                await RequestRoll.refreshForRollMessage(data.payload.rollMessageId)
                break
            case "deleteMsg":
                game.messages.get(data.payload.id).delete()
                break
            case "showDamage":
                OpposedDSK.showDamage(game.messages.get(data.payload.id), data.payload.hide)
                break
            case "clearCombat":
                if (game.combat) game.combat.nextRound()
                break
            case "trade":
                {
                    let source = data.payload.source.token ? game.actors.tokens[data.payload.source.token] : game.actors.get(data.payload.source.actor)
                    let target = data.payload.target.token ? game.actors.tokens[data.payload.target.token] : game.actors.get(data.payload.target.actor)
                    MerchantSheetDSK.finishTransaction(source, target, data.payload.price, data.payload.itemId, data.payload.buy, data.payload.amount)
                }
                break
            case "playWhisperSound":
                if (data.payload.whisper.includes(game.user.id))
                    foundry.audio.AudioHelper.play({ src: data.payload.soundPath, volume: 0.8, loop: false }, false);

                break
            case "socketedConditionAddActor":
                fromUuid(data.payload.id).then(item => {
                    const onUse = new OnUseEffect(item)
                    onUse.socketedConditionAddActor(data.payload.actors.map(x => game.actors.get(x)), data.payload.data)
                })
                break
            case "socketedConditionAdd":
                fromUuid(data.payload.id).then(item => {
                    const onUse = new OnUseEffect(item)
                    onUse.socketedConditionAdd(data.payload.targets, data.payload.data)
                })
                break
            case "socketedRemoveCondition":
                fromUuid(data.payload.id).then(item => {
                    const onUse = new OnUseEffect(item)
                    onUse.socketedRemoveCondition(data.payload.targets, data.payload.coreId)
                })
                break
            case "socketedActorTransformation":
                fromUuid(data.payload.id).then(item => {
                    const onUse = new OnUseEffect(item)
                    onUse.socketedActorTransformation(data.payload.targets, data.payload.update)
                })
                break
            case "applyActorDamage":
                fromUuid(data.payload.uuid).then(actor => actor?.applyDamage?.(data.payload.amount, { shared: true }))
                break
            case "deleteActorEffect":
                fromUuid(data.payload.uuid).then(effect => effect?.delete?.())
                break
            case "itemDrop":
                {
                    let sourceActor = data.payload.sourceActorId ? game.actors.get(data.payload.sourceActorId) : undefined
                    fromUuid(data.payload.itemId).then(item => {
                        dropToGround(sourceActor, item, data.payload.data, data.payload.amount)
                    })
                }
                break
            default:
                console.warn(`Unhandled socket data type ${data.type}`)
        }
    })
}
