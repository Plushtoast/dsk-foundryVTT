import EffektDSK from "./effekt.js"
import MacroRender from "./render.js"
import SymbolDSK from "./symbol.js"
import TokenDSK from "./token.js"

export default class EffektEndeDSK {
    static registry = {}
    static buffer = []
    static timer = null
    static hookId = null

    static register(sfName, basisEffektName, beschreibungFuerEnde) {
        if (!sfName || !basisEffektName) return null
        this.registry[sfName] = { sfName, basisEffektName, beschreibungFuerEnde }
        return foundry.utils.deepClone(this.registry[sfName])
    }

    static endData(effect) {
        const flag = EffektDSK.flag
        const flagged = effect.getFlag(flag.scope, flag.ende)
        if (flagged?.[flag.endeName] && flagged?.[flag.endeText]) {
            return {
                sfName: flagged[flag.endeId] || "",
                basisEffektName: flagged[flag.endeName],
                beschreibungFuerEnde: flagged[flag.endeText]
            }
        }
        const name = String(effect.name || "").trim().toLowerCase()
        return Object.values(this.registry).find(entry => {
            const basis = String(entry.basisEffektName || "").trim().toLowerCase()
            return name === basis || name.includes(basis)
        }) || null
    }

    static async sendCards() {
        const entries = this.buffer
        this.buffer = []
        this.timer = null
        if (!entries.length) return

        const groups = new Map()
        for (const entry of entries) {
            const key = `${entry.basisEffektName}::${entry.beschreibungFuerEnde}`
            if (!groups.has(key)) groups.set(key, { ...entry, namen: [] })
            groups.get(key).namen.push(entry.name)
        }

        for (const group of groups.values()) {
            const namen = [...new Set(group.namen)]
            const content = await MacroRender.render("effect-end.hbs", {
                icon: group.icon,
                basisEffektName: group.basisEffektName,
                beschreibung: group.beschreibungFuerEnde,
                namen
            })
            await foundry.documents.ChatMessage.implementation.create({ speaker: { alias: "System" }, content })
        }
    }

    static init() {
        if (this.hookId !== null) return
        this.hookId = foundry.helpers.Hooks.on("preDeleteActiveEffect", effect => {
            if (!effect) return
            const data = this.endData(effect)
            if (!data) return
            const activeGm = game.users.find(user => user.isGM && user.active)
            const maySend = activeGm ? game.user.isGM && game.user.id === activeGm.id : game.user.isGM
            if (!maySend) return
            const ahne = effect.getFlag(EffektDSK.flag.scope, EffektDSK.flag.ahne)
            this.buffer.push({
                name: TokenDSK.resolveName(effect.parent),
                icon: SymbolDSK.of(ahne || data.basisEffektName),
                basisEffektName: data.basisEffektName,
                beschreibungFuerEnde: data.beschreibungFuerEnde
            })
            clearTimeout(this.timer)
            this.timer = setTimeout(() => this.sendCards(), 500)
        })
    }
}
