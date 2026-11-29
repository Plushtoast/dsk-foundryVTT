import { veil } from "./aphasmas-schleier.js"
import BladeDanceDSK from "../../rules/automation/blade-dance.js"
import GabeDSK from "../framework/gabe.js"
import QsDSK from "../framework/qs.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "tanz-der-zweisamkeit",
    name: "Tanz der Zweisamkeit",
    rolle: "Verbunden"
}

const errors = {
    notCreated: "Tanz der Zweisamkeit konnte nicht angewendet werden.",
    veil: "Tanz der Zweisamkeit braucht Aphasmas Schleier.",
    consent: "Der Tanzpartner lässt die Verbindung zu?"
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!BladeDanceDSK.wearing(caster, veil)) return notifications.warn(errors.veil)
    const { actors, far } = ZielDSK.gather({ caster })
    const partner = actors.find(actor => actor.uuid !== caster.uuid)
    if (!partner) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    if (quality <= 0) return null
    const yes = await foundry.applications.api.DialogV2.wait({
        window: { title: keys.name },
        content: `<div class="dsk dsk-macro"><p class="macro-note">${errors.consent}</p></div>`,
        buttons: [
            { action: "ok", label: "dsk.ok", default: true, callback: () => true },
            { action: "cancel", label: "dsk.cancel", callback: () => false }
        ],
        rejectClose: false
    })
    if (!yes) return
    return GabeDSK.anwenden({
        ...args,
        qs: quality,
        keys: { ...keys, ahne: GabeDSK.ancestor(args.item), failure: errors.notCreated },
        ziele: [caster, partner],
        ausserhalb: far,
        dauer: { text: `${quality} Stunden`, duration: { value: quality, units: "hours" } }
    })
}
