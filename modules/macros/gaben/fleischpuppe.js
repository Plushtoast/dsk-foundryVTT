import GabeDSK from "../framework/gabe.js"

const keys = {
    id: "fleischpuppe",
    name: "Fleischpuppe",
    ahne: "Zerzal",
    ende: "zerzalFleischpuppe",
    endeText: "Die Besetzung endet.",
    own: "isFleischpuppe",
    rolle: "Besetzter Körper",
    failure: "Fleischpuppe wurde nicht angelegt."
}

export const id = keys.id
export const name = keys.name

export function run(args) {
    return GabeDSK.anwenden({ ...args, keys })
}
