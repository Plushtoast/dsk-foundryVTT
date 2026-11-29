import MacroRegistry from "../registry.js"
import * as ankerImDiesseits from "./anker-im-diesseits.js"
import * as anleiten from "./anleiten.js"
import * as aphasmasSchleier from "./aphasmas-schleier.js"
import * as aphasmasTanz from "./aphasmas-tanz.js"
import * as aufDenPfoten from "./auf-den-pfoten.js"
import * as beschutzerDesWurfs from "./beschutzer-des-wurfs.js"
import * as blickInDieSeele from "./blick-in-die-seele.js"
import * as blickInDieZwischenwelt from "./blick-in-die-zwischenwelt.js"
import * as blitzschlag from "./blitzschlag.js"
import * as ehrenschulden from "./ehrenschulden.js"
import * as eisenkrallen from "./eisenkrallen.js"
import * as farbenspiel from "./farbenspiel.js"
import * as fleischpuppe from "./fleischpuppe.js"
import * as kalteWut from "./kalte-wut.js"
import * as langeTasthaare from "./lange-tasthaare.js"

for (const macro of [
    ankerImDiesseits,
    anleiten,
    aphasmasSchleier,
    aphasmasTanz,
    aufDenPfoten,
    beschutzerDesWurfs,
    blickInDieSeele,
    blickInDieZwischenwelt,
    blitzschlag,
    ehrenschulden,
    eisenkrallen,
    farbenspiel,
    fleischpuppe,
    kalteWut,
    langeTasthaare
]) MacroRegistry.register(macro)
