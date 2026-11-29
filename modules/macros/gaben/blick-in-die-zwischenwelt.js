import GabeDSK from "../framework/gabe.js"
import SichtDSK from "../framework/sicht.js"
import TokenDSK from "../framework/token.js"

const keys = {
    id: "blick-in-die-zwischenwelt",
    name: "Blick in die Zwischenwelt",
    ende: "blickZwischenwelt",
    endeText: "Der Blick in die Zwischenwelt endet.",
    own: "isBlickInDieZwischenwelt",
    rolle: "Sehend",
    failure: "Blick in die Zwischenwelt wurde nicht angelegt.",
    ahne: {
        brueder: "Die Brüder aus Mitternacht Havena",
        mamosh: "Mamosh",
        meen: "Meen",
        fallback: "Zerzal"
    },
    profession: {
        brueder: ["brüder aus mitternacht", "brueder aus mitternacht", "bruder aus mitternacht"],
        mamosh: "mamosh",
        meen: "meen"
    }
}

export const id = keys.id
export const name = keys.name

function ahneFromProfession(actor) {
    const profession = String(actor?.system?.details?.profession || "").toLowerCase()
    if (keys.profession.brueder.some(entry => profession.includes(entry))) return keys.ahne.brueder
    if (profession.includes(keys.profession.mamosh)) return keys.ahne.mamosh
    if (profession.includes(keys.profession.meen)) return keys.ahne.meen
    return keys.ahne.fallback
}

export function run(args) {
    const caster = TokenDSK.caster({ actor: args.actor, testData: args.testData })
    const ahne = ahneFromProfession(caster)
    return GabeDSK.anwenden({
        ...args,
        keys: { ...keys, ahne },
        changes: (_quality, caster) => SichtDSK.invisibleView(SichtDSK.sightRange(TokenDSK.find(caster)))
    })
}
