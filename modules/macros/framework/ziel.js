import ReichweiteDSK from "./reichweite.js"
import TokenDSK from "./token.js"

export default class ZielDSK {
    static errors = {
        none: "Kein Ziel ausgewählt.",
        range: "Kein ausgewähltes Ziel liegt in der Reichweite der Gabe."
    }

    static tokens() {
        return [...(globalThis.game?.user?.targets || [])]
    }

    static gather({ caster, steps = null } = {}) {
        const origin = TokenDSK.find(caster)
        const ok = []
        const far = []
        for (const token of this.tokens()) {
            const distance = ReichweiteDSK.between(origin, token)
            if (ReichweiteDSK.keep(distance, steps)) ok.push(token)
            else far.push(token)
        }
        return {
            actors: ok.map(token => token.actor).filter(Boolean),
            far: far.map(token => ({ name: token.document?.name || token.name || TokenDSK.unknown }))
        }
    }
}
