import { DefaultAppv2 } from "../../applications/api/baseapp.js";
import DSKUtility from "../utility-dsk.js";
const { renderTemplate } = foundry.applications.handlebars;

export class PatchViewer extends DefaultAppv2 {
    constructor(json, app) {
        super(app)
        this.json = json
    }

    static DEFAULT_OPTIONS = {
        classes: ['dsk', 'largeDialog', 'patches'],
        position: {
            width: 740,
            height: 740,
        },
        window: {
            title: 'Changelog',
            resizable: true,
        },
    };

    static PARTS = {
        main: {
            template: 'systems/dsk/templates/system/patchviewer.hbs',
        },
    };

    static TABS = {
        sheet: {
            tabs: [
                { id: 'newcontent', label: 'News' },
                { id: 'changelog', label: 'Changelog' },
                { id: 'content', label: 'dsk.patchViewer.tab.store' },
            ],
            initial: 'newcontent',
        },
    };

    async _prepareContext(_options) {
        const data = await super._prepareContext(_options);
        let version = this.json["notes"][this.json["notes"].length - 1]
        const patchName = this.json["default"].replace(/VERSION/g, version.version)
        let msg = `<h2>CHANGELOG</h2><p>${patchName}. </br><b>Important updates</b>: ${version.text}</p><p>For details or proposals visit our github page at <a href="https://github.com/Plushtoast/dsk-foundryVTT" target="_blank">Github</a> or show the <a style="text-decoration: underline;color:#ff6400;" class="showPatchViewer">Full Changelog in Foundry</a>. Have fun.</p>`
        await ChatMessage.create(DSKUtility.chatDataSetup(msg, "roll"))

        const lang = game.i18n.lang
        const changelog = await renderTemplate(`systems/dsk/lazy/patchhtml/changelog_${lang}_${version.version}.html`)
        const news = await renderTemplate(`systems/dsk/lazy/patchhtml/news_${lang}_${version.version}.html`)

        const prevVersions = [this.json["notes"][this.json["notes"].length - 2]].filter(x => x != undefined)
        const hasPrevVersions = prevVersions.length > 0
        const prevChangeLogs = hasPrevVersions ? await Promise.all(prevVersions.map(async (x) => await renderTemplate(`systems/dsk/lazy/patchhtml/changelog_${lang}_${x.version}.html`))) : []
        const prevNews = hasPrevVersions ? await Promise.all(prevVersions.map(async (x) => await renderTemplate(`systems/dsk/lazy/patchhtml/news_${lang}_${x.version}.html`))) : []
        const modules = await renderTemplate(`systems/dsk/lazy/patchhtml/modules_${lang}.html`)

        return {
            ...data,
            patchName,
            changelog,
            news,
            prevVersions,
            prevChangeLogs,
            prevNews,
            modules
        }
    }
}
