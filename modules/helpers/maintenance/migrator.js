import { PatchViewer } from "./patchviewer.js";
import DSKUtility from "../utility-dsk.js"

async function setupDefaulTokenConfig() {
    if (!game.settings.get("dsk", "defaultConfigFinished")) {
        console.log("Configuring default token settings")
        let defaultToken = game.settings.get('core', 'prototypeTokenOverrides');

        defaultToken.base.displayName = CONST.TOKEN_DISPLAY_MODES.OWNER_HOVER;
        defaultToken.base.displayBars = CONST.TOKEN_DISPLAY_MODES.OWNER_HOVER;
        defaultToken.base.disposition = CONST.TOKEN_DISPOSITIONS.NEUTRAL;
        defaultToken.bar1 = { attribute: "status.wounds" }
        defaultToken.character.sight.enabled = true;
        await game.settings.set('core', 'prototypeTokenOverrides', defaultToken);
        await game.settings.set("core", "leftClickRelease", true)
        await game.settings.set("dsk", "defaultConfigFinished", true)
        await migrateToV13()
    }
}

async function migrateToV13() {
    const combatTrackerConfig = game.settings.get('core', 'combatTrackerConfig');
    foundry.utils.mergeObject(combatTrackerConfig, {
        turnMarker: {
            src: 'systems/dsk/icons/backgrounds/dasbunteauge.webp',
            animation: 'spin',
        },
    });
    await game.settings.set('core', 'combatTrackerConfig', combatTrackerConfig);
}

async function migrateDSK(currentVersion, migrationVersion) {
    await showPatchViewer()

    if (currentVersion < 29) {
        await migrateToV13();
    }

    await game.settings.set("dsk", "migrationVersion", migrationVersion)
}

export async function showPatchViewer() {
    const existing = foundry.applications.instances.get(PatchViewer.ID)
    if (existing) return existing.render(true)

    const notes = await fetch("systems/dsk/lazy/updatenotes.json")
    const json = await notes.json()
    new PatchViewer(json).render(true)
}


function betaWarning() {
    const msg = "This is the beta version for DSK for Foundry v10. You might encounter on or more issues. Please report those on the official DSK Github. Thank you."
    ChatMessage.create(DSKUtility.chatDataSetup(msg));
}

export default function migrateWorld() {
    Hooks.once("ready", async function () {
        setDefaultSkin();
        
        if (!game.user.isGM) return

        //betaWarning()
        await setupDefaulTokenConfig()
        const currentVersion = await game.settings.get("dsk", "migrationVersion")
        const NEEDS_MIGRATION_VERSION = 31
        const needsMigration = currentVersion < NEEDS_MIGRATION_VERSION

        if (!needsMigration) return;

        migrateDSK(currentVersion, NEEDS_MIGRATION_VERSION)
    })
};

async function setDefaultSkin() {
  const uiConfig = game.settings.get('core', 'uiConfig');

  const setDefaults = uiConfig.colorScheme.interface != 'light' || uiConfig.colorScheme.applications != 'light';
  if (!setDefaults) return;

  const proceed = await foundry.applications.api.DialogV2.confirm({
    content: `<p>${_loc('dsk.DSKError.invalidSkinCombination')}</p>`,
    rejectClose: false,
    modal: true
  });
  if (!proceed) return;

  await game.settings.set('core', 'uiConfig', {
    ...uiConfig,
    colorScheme: {
      ...uiConfig.colorScheme,
      interface: 'light',
      applications: 'light',
    },
  });
}
