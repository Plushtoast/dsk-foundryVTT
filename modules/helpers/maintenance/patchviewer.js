import { DefaultAppv2 } from "../../applications/api/baseapp.js";
import DSKUtility from "../utility-dsk.js";
const { renderTemplate } = foundry.applications.handlebars;

const SHOP = "https://www.f-shop.de/virtual-tabletops/die-schwarze-katze-vtt";

export class PatchViewer extends DefaultAppv2 {
    static ID = "dsk-patch-viewer";

    static CATALOG = [
        {
            id: "dsk-core",
            category: "rules",
            href: `${SHOP}/regel-module/3196/die-schwarze-katze-regelwerk-fuer-foundry-vtt`,
            image: "https://www.f-shop.de/media/image/1a/a1/ca/ESD090_0_0999_600x600.jpg",
        },
        {
            id: "dsk-fasar",
            category: "rules",
            href: `${SHOP}/abenteuer-module/4137/die-schwarze-katze-fasar-bruechiger-frieden-fuer-foundry-vtt`,
            image: "https://www.f-shop.de/media/image/a5/4a/27/ESD093_0_0999.jpg",
        },
        {
            id: "dsk-bestiary",
            category: "content",
            href: `${SHOP}/regel-module/3436/die-schwarze-katze-bestiarium-fuer-foundry-vtt`,
            image: "https://www.f-shop.de/media/image/13/ec/68/ESD091_0_0999.jpg",
        },
        {
            id: "dsk-beginnersbox",
            category: "adventure",
            href: "https://www.f-shop.de/detail/index/sArticle/3723",
            image: "https://www.f-shop.de/media/image/86/d9/29/ESD092_0_0999.jpg",
        },
    ];

    static HEADER = {
        newcontent: { icon: "fa-solid fa-newspaper", title: "dsk.patchViewer.header.news" },
        changelog: { icon: "fa-solid fa-clock-rotate-left", title: "dsk.patchViewer.header.changelog" },
        content: { icon: "fa-solid fa-store", title: "dsk.patchViewer.header.store" },
    };

    constructor(json, app) {
        super(app);
        this.json = json;
        this.versionIndex = 3;
    }

    static DEFAULT_OPTIONS = {
        id: PatchViewer.ID,
        classes: ["dsk", "largeDialog", "patches"],
        position: {
            width: 960,
            height: 820,
        },
        window: {
            title: "dsk.patchViewer.windowTitle",
            resizable: true,
            contentClasses: ["patchviewer"],
        },
        actions: {
            showMore: this.#showMore,
            closeFeatured: this.#closeFeatured,
            scrollToCategory: this.#scrollToCategory,
        },
    };

    static PARTS = {
        header: {
            template: "systems/dsk/templates/system/patchviewer/header.hbs",
        },
        tabs: {
            template: "systems/dsk/templates/system/dsktabs.hbs",
        },
        newcontent: {
            template: "systems/dsk/templates/system/patchviewer/news.hbs",
            scrollable: [""],
        },
        changelog: {
            template: "systems/dsk/templates/system/patchviewer/changelog.hbs",
            scrollable: [""],
        },
        content: {
            template: "systems/dsk/templates/system/patchviewer/modules.hbs",
            scrollable: [""],
        },
    };

    static TABS = {
        sheet: {
            tabs: [
                { id: "newcontent", icon: "fa-solid fa-newspaper", label: "dsk.patchViewer.tab.news" },
                { id: "changelog", icon: "fa-solid fa-clock-rotate-left", label: "dsk.patchViewer.tab.changelog" },
                { id: "content", icon: "fa-solid fa-store", label: "dsk.patchViewer.tab.store" },
            ],
            initial: "newcontent",
        },
    };

    async _prepareContext(_options) {
        const data = await super._prepareContext(_options);
        const notes = this.json.notes;
        const version = notes[notes.length - 1];
        const patchName = this.json.default.replace(/VERSION/g, version.version);
        if (!this._announced) {
            this._announced = true;
            const msg = `<h2>CHANGELOG</h2><p>${patchName}. </br><b>Important updates</b>: ${version.text}</p><p>For details or proposals visit our github page at <a href="https://github.com/Plushtoast/dsk-foundryVTT" target="_blank">Github</a> or show the <a style="text-decoration: underline;color:#ff6400;" class="showPatchViewer">Full Changelog in Foundry</a>. Have fun.</p>`;
            await ChatMessage.create(DSKUtility.chatDataSetup(msg, "roll"));
        }

        const current = await this.#loadPair(version);
        const previous = notes[notes.length - 2];
        const prev = previous ? await this.#loadPair(previous) : { changelog: "", news: "" };
        const modules = this.#catalog();

        return {
            ...data,
            patchName,
            versionLabel: version.version,
            releaseUrl: `https://github.com/Plushtoast/dsk-foundryVTT/releases/tag/${version.version}`,
            shopUrl: _loc("dsk.fshopLink"),
            changelog: current.changelog,
            news: current.news,
            prevChangeLogs: prev.changelog ? [prev.changelog] : [],
            prevNews: prev.news ? [prev.news] : [],
            modules,
            featured: modules.flatMap((category) => category.items).slice(0, 3),
            installed: modules.reduce((sum, category) => sum + category.owned, 0),
            moduleCount: modules.reduce((sum, category) => sum + category.items.length, 0),
        };
    }

    #catalog() {
        const groups = new Map();
        for (const entry of PatchViewer.CATALOG) {
            const owned = !!game.modules.get(entry.id)?.active;
            const item = {
                ...entry,
                owned,
                label: _loc(`dsk.patchViewer.modules.items.${entry.id}.label`),
                text: _loc(`dsk.patchViewer.modules.items.${entry.id}.text`),
            };
            if (!groups.has(entry.category)) groups.set(entry.category, []);
            groups.get(entry.category).push(item);
        }
        return [...groups.entries()].map(([id, items]) => ({
            id,
            name: _loc(`dsk.patchViewer.modules.categories.${id}`),
            items,
            owned: items.filter((item) => item.owned).length,
        }));
    }

    async #loadPair(version) {
        const [changelog, news] = await Promise.all([
            this.#loadHtml("changelog", version.version),
            this.#loadHtml("news", version.version),
        ]);
        return { changelog, news };
    }

    async #loadHtml(kind, version) {
        const langs = [...new Set([game.i18n.lang, "de"])];
        for (const lang of langs) {
            try {
                return await renderTemplate(`systems/dsk/lazy/patchhtml/${kind}_${lang}_${version}.html`);
            } catch (error) {
                /* try the next language */
            }
        }
        return "";
    }

    async _onRender(context, options) {
        await super._onRender(context, options);
        this.#updateHeader(this.tabGroups.sheet ?? "newcontent");
        this.element.querySelector(".store-search")?.addEventListener("input", (event) => {
            this.#filterStore(event.currentTarget.value);
        });
    }

    changeTab(tab, group, options) {
        super.changeTab(tab, group, options);
        if (group === "sheet") this.#updateHeader(tab);
    }

    #updateHeader(tab) {
        const config = PatchViewer.HEADER[tab];
        if (!config || !this.element) return;
        const icon = this.element.querySelector(".patch-header__icon");
        const title = this.element.querySelector(".patch-header__title");
        if (icon) icon.className = `patch-header__icon ${config.icon}`;
        if (title) title.textContent = _loc(config.title);
    }

    #filterStore(query) {
        const needle = query.trim().toLowerCase();
        for (const card of this.element.querySelectorAll(".store-card")) {
            const text = card.textContent.toLowerCase();
            card.hidden = !!needle && !text.includes(needle);
        }
        for (const section of this.element.querySelectorAll(".store-category")) {
            section.hidden = !section.querySelector(".store-card:not([hidden])");
        }
    }

    #scrollTo(anchor) {
        const container = this.element?.querySelector('.tab[data-tab="content"]');
        const target = anchor ? this.element?.querySelector(`#${CSS.escape(anchor)}`) : null;
        if (!container || !target) return;
        const top = target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 8;
        container.scrollTo({ top, behavior: "smooth" });
    }

    static #scrollToCategory(_event, target) {
        this.#scrollTo(target?.dataset?.target);
    }

    static #closeFeatured(_event, target) {
        target?.closest(".news-featured")?.classList.add("hidden");
    }

    static async #showMore(_event, target) {
        const notes = this.json.notes;
        const entry = notes[notes.length - this.versionIndex];
        const buttons = this.element.querySelectorAll('[data-action="showMore"]');
        if (!entry) {
            for (const button of buttons) button.hidden = true;
            return;
        }
        const data = await this.#loadPair(entry);
        this.element.querySelector(".changelogsection")?.insertAdjacentHTML("beforeend", `<hr class="patch-break">${data.changelog}`);
        this.element.querySelector(".newssection")?.insertAdjacentHTML("beforeend", `<hr class="patch-break">${data.news}`);
        this.versionIndex += 1;
        if (!notes[notes.length - this.versionIndex]) {
            for (const button of buttons) button.hidden = true;
        }
    }
}
