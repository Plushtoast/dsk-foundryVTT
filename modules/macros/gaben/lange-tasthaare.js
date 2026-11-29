import GabeDSK from "../framework/gabe.js"
import SichtDSK from "../framework/sicht.js"

const keys = {
    id: "lange-tasthaare",
    name: "Lange Tasthaare",
    ahne: "Zerzal",
    ende: "zerzalTasthaare",
    endeText: "Die Tasthaare legen sich wieder an.",
    own: "isLangeTasthaare",
    rolle: "Tastend",
    failure: "Lange Tasthaare wurde nicht angelegt."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    return GabeDSK.anwenden({
        ...args,
        keys,
        changes: (quality) => SichtDSK.whiskers(quality)
    })
}
