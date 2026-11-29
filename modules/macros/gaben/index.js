import MacroRegistry from "../registry.js"
import * as blickInDieZwischenwelt from "./blick-in-die-zwischenwelt.js"
import * as farbenspiel from "./farbenspiel.js"
import * as fleischpuppe from "./fleischpuppe.js"
import * as kalteWut from "./kalte-wut.js"
import * as langeTasthaare from "./lange-tasthaare.js"

for (const macro of [farbenspiel, fleischpuppe, kalteWut, langeTasthaare, blickInDieZwischenwelt]) MacroRegistry.register(macro)
