import DSKUtility from "./helpers/utility-dsk.js"
import ActorDSK from "./documents/actor/actor-dsk.js"
import ItemDSK from "./documents/item/item-dsk.js"
import ActorSheetDSK from "./applications/sheets/actor/actor-sheet.js"
import ItemSheetDSK from "./applications/sheets/item/item-sheet.js"
import { initHooks } from "./hooks/init.js"
import DSK from "./config/config-dsk.js"
import ActorSheetCharacter from "./applications/sheets/actor/character-sheet.js"
import ActorSheetCreature from "./applications/sheets/actor/creature-sheet.js"
import ActorSheetNPC from "./applications/sheets/actor/npc-sheet.js"
import DSKItemLibrary from "./applications/apps/itemlibrary/itemlibrary.js"
import DSKActiveEffect from "./documents/active-effect/dsk_active_effects.js"
import DSKHotbar from "./applications/hud/hotbar.js"
import DSKInitializer from "./helpers/maintenance/initializer.js"
import { DSKCombat } from "./documents/combat/combat.js"
import { DSKCombatant } from "./documents/combat/combatant.js"
import { DSKCombatTracker } from "./applications/sidebar/combat_tracker.js"
import DSKChatListeners from "./applications/sidebar/chat_listeners.js"
import SpecialabilityRulesDSK from "./rules/specialability-rules.js"
import AdvantageRulesDSK from "./rules/advantage-rules.js"
import Migrakel from "./helpers/maintenance/migrakel.js"
import DSKStatusEffects from "./documents/active-effect/status_effects.js"
import DPS from "./rules/automation/derepositioningsystem.js"
import DiceDSK from "./dice/dice-dsk.js"
import RollMemory from "./dice/roll_memory.js"
import MacroDSK from "./helpers/macroControl.js"
import RequestRoll from "./rules/queries/request-roll.js"
import InformationQueryService from "./rules/queries/information-query.js"
import "./hooks/pause.js"
import { DSKToken } from "./canvas/placeables/token.js"
import { DSKTokenDocument } from "./documents/token/token-document.js"
import { DSKTokenRuler } from "./canvas/placeables/token-ruler.js"
import { CombatantDataModels, DSK_ACTOR_MODELS, DSK_ITEM_MODELS, registerDataModels } from "./data/model.js"
import TestSuite from "./helpers/testsuite.js"
import EffectOverviewApp from "./applications/apps/effect-overview-app.js"

Hooks.once("init", () => {
    console.log("Initializing DSK system")

    CONFIG.statusEffects = Object.fromEntries(DSK.statusEffects.map(effect => [effect.id, effect]))
    game.dsk = {
        apps: {
            DSKUtility,
            DSKInitializer,
            DSKChatListeners,
            SpecialabilityRulesDSK,
            AdvantageRulesDSK,
            Migrakel,
            DPS,
            DiceDSK,
            DSKStatusEffects,
            RequestRoll,
            InformationQueryService
        },
        documents: {
            ActorDSK,
            ItemDSK
        },
        sheets: {
            ActorSheetDSK,
            ItemSheetDSK,
            ActorSheetCreature,
            ActorSheetCharacter,
            ActorSheetNPC
        },
        config: DSK,
        macro: MacroDSK,
        memory: new RollMemory(),
        itemLibrary: new DSKItemLibrary(),
        dataModels: {
            Combatant: CombatantDataModels,
            Actor: DSK_ACTOR_MODELS,
            Item: DSK_ITEM_MODELS
        },
        TestSuite,
        effectOverview: EffectOverviewApp
    }

    CONFIG.Actor.documentClass = ActorDSK
    CONFIG.Item.documentClass = ItemDSK
    CONFIG.ActiveEffect.documentClass = DSKActiveEffect
    CONFIG.ui.combat = DSKCombatTracker
    CONFIG.ui.hotbar = DSKHotbar
    CONFIG.Combat.documentClass = DSKCombat
    CONFIG.Combatant.dataModels = CombatantDataModels;
    CONFIG.Combatant.documentClass = DSKCombatant
    CONFIG.ActiveEffect.documentClass = DSKActiveEffect
    CONFIG.ChatMessage.template = "systems/dsk/templates/chat/chat-message.hbs"
    CONFIG.ActiveEffect.legacyTransferral = false
    CONFIG.Token.objectClass = DSKToken
    CONFIG.Token.documentClass = DSKTokenDocument;
    CONFIG.Token.rulerClass = DSKTokenRuler;
    CONFIG.Token.movement.defaultSpeed = 16;

    // Register DataModels for Actors and Items
    registerDataModels()
    RequestRoll.register()
})

initHooks()
