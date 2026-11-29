import { increaseFontSize } from "../helpers/ui/font-size-picker.js";
import DSKStatusEffects from "../documents/active-effect/status_effects.js";
import DSKChatAutoCompletion from "../applications/sidebar/chat_autocompletion.js";
import { bindImgToCanvasDragStart } from "../helpers/media/img-tile-drop.js";

export { increaseFontSize };

export function setupJournal() {
    Hooks.on("getHeaderControlsJournalEntrySheet", (sheet, buttons) => {
        buttons.unshift({
            label: 'dsk.SHEET.increaseFontSize',
            icon: 'fas fa-arrows-up-down',
            onClick: async () => {
                increaseFontSize($(sheet.element).find('.journal-entry-pages'))
            },
        });

        if (!sheet.document.sceneNote && !sheet.document.pages.some((x) => x.sceneNote)) return;

        buttons.unshift({
            label: 'dsk.SHEET.panMapNote',
            icon: 'fas fa-map-pin',
            onClick: async () => {
                const currentPage = sheet.pageIndex;
                const pages = Array.from(sheet.document.pages);

                let doc;
                if (pages[currentPage].sceneNote) doc = pages[currentPage];
                else if (sheet.document.sceneNote) doc = sheet.document;
                else {
                    doc = pages.find((x) => x.sceneNote);
                    if (!doc) return;
                }
                canvas.notes.panToNote(doc.sceneNote);
            },
        });
    })

    Hooks.on("renderJournalEntryPageSheet", (app, jhtml, data, options) => {
        if (!app.isView) return;

        for (const child of jhtml.children) {
            const html = $(child);
            DSKChatAutoCompletion.bindRollCommands(html)
            DSKStatusEffects.bindButtons(html)
            html.find('img').on('mousedown', ev => {
                if (ev.button == 2)
                    game.dsk.apps.DSKUtility.showArtwork({
                        name: app.document.name,
                        uuid: "",
                        img: ev.currentTarget.getAttribute("src")
                    })
            })
            bindImgToCanvasDragStart(html)
        }
    })
}
