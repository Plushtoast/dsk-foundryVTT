import MacroRender from "./render.js"
import SymbolDSK from "./symbol.js"

export default class GabenUiDSK {
    static flag = {
        scope: "dsk",
        card: "gabenAnfrage",
        name: "gabenName",
        applied: "angewendet",
        user: "anfragenderUserId"
    }

    static rollenOf(ziele = []) {
        const rollen = new Map()
        for (const ziel of ziele) {
            const name = typeof ziel === "string" ? ziel : ziel?.name || "Unbekannt"
            const rolle = typeof ziel === "string" ? "Ziel" : ziel?.rolle || "Ziel"
            if (!rollen.has(rolle)) rollen.set(rolle, [])
            rollen.get(rolle).push(name)
        }
        return [...rollen.entries()].map(([rolle, namen]) => ({ rolle, namen: [...new Set(namen)] }))
    }

    static namenOf(eintraege = []) {
        return eintraege.map(ziel => typeof ziel === "string" ? ziel : ziel?.name || "Unbekannt")
    }

    static async content({
        gabenName = "Ahnengabe",
        ahne = "Ahne",
        beschreibung = "",
        wirkender = "",
        ziele = [],
        misserfolge = [],
        dauerText = "",
        angewendet = false,
        erfolgreich = false,
        hinweis = "",
        detailsTitel = "Gabenwirkung"
    } = {}) {
        return MacroRender.render("gift-card.hbs", {
            gabenName,
            symbol: SymbolDSK.of(ahne),
            beschreibung,
            detailsTitel,
            angewendet: Boolean(angewendet),
            erfolgreich: Boolean(erfolgreich),
            wirkender,
            wirkenderItems: wirkender ? [wirkender] : [],
            rollen: this.rollenOf(ziele),
            misserfolge: this.namenOf(misserfolge),
            hinweis,
            dauerText
        })
    }

    static async create(config = {}) {
        const flag = this.flag
        const user = game.user
        return foundry.documents.ChatMessage.implementation.create({
            user: user.id,
            speaker: { alias: "System" },
            flags: {
                [flag.scope]: {
                    [flag.card]: true,
                    [flag.name]: config.gabenName,
                    [flag.applied]: Boolean(config.angewendet),
                    [flag.user]: config.anfragenderUserId || user.id
                }
            },
            content: await this.content(config)
        })
    }

    static effectBody({ beschreibung = "", hinweis = "", dauerText = "" } = {}) {
        return MacroRender.render("effect-body.hbs", { beschreibung, hinweis, dauerText })
    }
}
