import GabeDSK from "../framework/gabe.js"
import GabenUiDSK from "../framework/gaben-ui.js"
import NurtiBowlDSK from "../../rules/automation/nurti-bowl.js"
import QsDSK from "../framework/qs.js"
import TokenDSK from "../framework/token.js"

const { notifications } = ui

const keys = {
    id: "sattigende-speise",
    name: "Sättigende Speise",
    rolle: "Genährt"
}

const errors = {
    notCreated: "Sättigende Speise konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!NurtiBowlDSK.present(caster)) return notifications.warn(NurtiBowlDSK.errors.missing)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    if (quality <= 0) return null
    return GabenUiDSK.create({
        gabenName: keys.name,
        ahne: GabeDSK.ancestor(args.item),
        beschreibung: String(args.item?.system?.effect || "").trim(),
        wirkender: TokenDSK.resolveName(caster),
        ziele: [{ name: TokenDSK.resolveName(caster), rolle: keys.rolle }],
        hinweis: `${quality} Katzen, ein Tag`,
        angewendet: true,
        erfolgreich: true
    })
}
