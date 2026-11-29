import GabeDSK from "../framework/gabe.js"
import GabenUiDSK from "../framework/gaben-ui.js"
import NurtiBowlDSK from "../../rules/automation/nurti-bowl.js"
import QsDSK from "../framework/qs.js"
import TokenDSK from "../framework/token.js"
import ZielDSK from "../framework/ziel.js"

const { notifications } = ui

const keys = {
    id: "milch-der-reinigung",
    name: "Milch der Reinigung",
    rolle: "Trinkend"
}

const errors = {
    notCreated: "Milch der Reinigung konnte nicht angewendet werden."
}

export const id = keys.id
export const name = keys.name

export async function run(args) {
    const caster = TokenDSK.caster(args)
    if (!caster) return notifications.warn(TokenDSK.errors.select)
    if (!NurtiBowlDSK.present(caster)) return notifications.warn(NurtiBowlDSK.errors.missing)
    const { actors, far } = ZielDSK.gather({ caster })
    const target = actors[0]
    if (!target) return notifications.warn(far.length ? ZielDSK.errors.range : ZielDSK.errors.none)
    const quality = QsDSK.ermitteln({ actor: caster, testDataObj: args.testData, qs: args.qs })
    if (quality <= 0) return null
    return GabenUiDSK.create({
        gabenName: keys.name,
        ahne: GabeDSK.ancestor(args.item),
        beschreibung: String(args.item?.system?.effect || "").trim(),
        wirkender: TokenDSK.resolveName(caster),
        ziele: [{ name: TokenDSK.resolveName(target), rolle: keys.rolle }],
        misserfolge: far,
        hinweis: `Gift bis Stufe ${quality}`,
        angewendet: true,
        erfolgreich: true
    })
}
