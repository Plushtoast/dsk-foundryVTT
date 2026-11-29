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
import * as falscheFahrte from "./falsche-fahrte.js"
import * as friedvolleAura from "./friedvolle-aura.js"
import * as funkenfell from "./funkenfell.js"
import * as geisterbann from "./geisterbann.js"
import * as geisterdiener from "./geisterdiener.js"
import * as geisterfessel from "./geisterfessel.js"
import * as geisterfreund from "./geisterfreund.js"
import * as geisterruf from "./geisterruf.js"
import * as geisterschrecken from "./geisterschrecken.js"
import * as geteiltesLeid from "./geteiltes-leid.js"
import * as grausamesSpiel from "./grausames-spiel.js"
import * as herzschlag from "./herzschlag.js"
import * as hustenUndJucken from "./husten-und-jucken.js"
import * as hypnotischesStarren from "./hypnotisches-starren.js"
import * as farbenspiel from "./farbenspiel.js"
import * as fleischpuppe from "./fleischpuppe.js"
import * as kalteWut from "./kalte-wut.js"
import * as kaltesStarren from "./kaltes-starren.js"
import * as klemmendeTur from "./klemmende-tur.js"
import * as klugeFrage from "./kluge-frage.js"
import * as koder from "./koder.js"
import * as langeTasthaare from "./lange-tasthaare.js"
import * as mausemeister from "./mausemeister.js"
import * as meisterklinge from "./meisterklinge.js"
import * as milchDerKlarheit from "./milch-der-klarheit.js"
import * as milchDerReinigung from "./milch-der-reinigung.js"
import * as nurtisSchale from "./nurtis-schale.js"
import * as nurtisSchmeicheln from "./nurtis-schmeicheln.js"
import * as putzen from "./putzen.js"
import * as roterSchimmer from "./roter-schimmer.js"
import * as rufDerMutter from "./ruf-der-mutter.js"
import * as sattigendeSpeise from "./sattigende-speise.js"
import * as schlimmerKater from "./schlimmer-kater.js"
import * as schnurrenDerMutter from "./schnurren-der-mutter.js"
import * as schwarzeKatze from "./schwarze-katze.js"
import * as seelenbindung from "./seelenbindung.js"
import * as strengeMutter from "./strenge-mutter.js"
import * as tanzDerKlingen from "./tanz-der-klingen.js"
import * as tanzDerZweisamkeit from "./tanz-der-zweisamkeit.js"
import * as trostendeMutter from "./trostende-mutter.js"
import * as verborgenerWurf from "./verborgener-wurf.js"
import * as weckruf from "./weckruf.js"
import * as weisserSpeer from "./weisser-speer.js"
import * as wundenLecken from "./wunden-lecken.js"
import * as zielscheibe from "./zielscheibe.js"
import * as blutheilung from "./blutheilung.js"
import * as fledermausleib from "./fledermausleib.js"
import * as hypnotischerBlick from "./hypnotischer-blick.js"
import * as maunzenderBefehl from "./maunzender-befehl.js"
import * as unnaturlicheKraft from "./unnaturliche-kraft.js"
import * as unnaturlicheSchnelligkeit from "./unnaturliche-schnelligkeit.js"
import * as toteErwecken from "./tote-erwecken.js"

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
    falscheFahrte,
    friedvolleAura,
    funkenfell,
    geisterbann,
    geisterdiener,
    geisterfessel,
    geisterfreund,
    geisterruf,
    geisterschrecken,
    geteiltesLeid,
    grausamesSpiel,
    herzschlag,
    hustenUndJucken,
    hypnotischesStarren,
    farbenspiel,
    fleischpuppe,
    kalteWut,
    kaltesStarren,
    klemmendeTur,
    klugeFrage,
    koder,
    langeTasthaare,
    mausemeister,
    meisterklinge,
    milchDerKlarheit,
    milchDerReinigung,
    nurtisSchale,
    nurtisSchmeicheln,
    putzen,
    roterSchimmer,
    rufDerMutter,
    sattigendeSpeise,
    schlimmerKater,
    schnurrenDerMutter,
    schwarzeKatze,
    seelenbindung,
    strengeMutter,
    tanzDerKlingen,
    tanzDerZweisamkeit,
    trostendeMutter,
    verborgenerWurf,
    weckruf,
    weisserSpeer,
    wundenLecken,
    zielscheibe,
    blutheilung,
    fledermausleib,
    hypnotischerBlick,
    maunzenderBefehl,
    unnaturlicheKraft,
    unnaturlicheSchnelligkeit,
    toteErwecken
]) MacroRegistry.register(macro)
