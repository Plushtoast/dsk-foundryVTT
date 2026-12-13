import DSKUtility from "../../../helpers/utility-dsk.js"
import ADVANCEDFILTERS from "./itemlibrary_advanced_filters.js"
import { DefaultAppv2 } from "../../api/baseapp.js";
import DSK from "../../../config/config-dsk.js";
import ItemLibraryIndexLoader from "./indexLoader.js";
import ItemLibraryListColumns from "./listColumns.js";
import SearchDocument, { AdvancedSearchDocument } from "./searchDocument.js";
import DSKSystemConfiguration from "./systemConfiguration.js";
import { SheetTooltip } from "../../../helpers/ui/tooltip.js";
const { getProperty, debounce, duplicate } = foundry.utils
const { renderTemplate } = foundry.applications.handlebars;

export default class DSKItemLibrary extends DefaultAppv2 {
  pageSize = 60
  filterLimit = 10000
  searchDebounceMs = 200

  static VIEW_MODES = ['cards', 'list'];

  static DEFAULT_OPTIONS = {
    id: 'DSKItemLibrary',
    classes: ['dsk', 'itemlibrary'],
    position: {
      width: 1100,
      height: 800,
    },
    window: {
      resizable: true,
      title: 'dsk.ItemLibrary',
    },
    actions: {
      toggleAdvancedMode: this._toggleAdvancedMode,
      filterChange: this._filterChange,
      filterItem: this._filterItem,
      itemName: { handler: this._itemName, buttons: [0, 2] },
      showDetails: this._showDetails,
      toggleWorldIndex: this._toggleWorldIndex,
      fulltextsearch: this._fulltextsearch,
      tabClick: this._tabClick,
      selectLibraryView: this._selectLibraryView,
      sortListColumn: this._sortListColumn,
    },
  };

  static PARTS = {
    library: {
      template: 'systems/dsk/templates/system/itemlibrary.hbs',
      templates: [
        'systems/dsk/templates/system/libraryCategory.hbs',
      ],
    },
  };

  static TABS = {
    sheet: {
      tabs: [
        { id: 'equipment', label: 'TYPES.Item.equipment' },
        { id: 'character', label: 'TYPES.Actor.character' },
        { id: 'spell', label: 'dsk.SPECIALABILITYCATEGORIES.ahnen' },
        { id: 'journal', label: 'Journal' },
        { id: 'zoo', label: 'dsk.zoo' },
      ],
      initial: 'equipment',
    },
  };

  get template() {
    return DSKItemLibrary.PARTS.library.template;
  }

  constructor(options = {}) {
    super(options)

    this._debouncedFilterItems = foundry.utils.debounce((category) => {
      this.filterItems(category);
    }, this.searchDebounceMs);

    this.indexLoader = new ItemLibraryIndexLoader();
    this.advancedFiltering = false
    this.viewMode = 'list'
    this.listSort = { column: 'name', direction: 'asc' }
    this.resultCounts = {}
    
    // Initialize indexes synchronously to avoid race conditions with _onRender
    this.indexes = {}
    this.detailFilter = {}
    this.detailStoreBySubcategory = {}
    this.candidateUuidsBySubcategory = {}
    this.detailEnrichmentInFlight = {}
    this.models = {}
    this._modelsInitialized = false

    // Store the init promise so _onRender can await it
    this._initPromise = this.loadSystemSpecificConfig().then(() => {
      this.prepareIndexes()
    })
  }

  async loadSystemSpecificConfig() {
    this.systemConfiguration = DSKSystemConfiguration
    this.systemConfiguration.initialize()
    // Settings may not be registered yet during init hook - use try/catch with default
    try {
      this.fullTextSearch = game.settings.get("dsk", "indexDescription") && this.systemConfiguration.hasDescription
    } catch {
      this.fullTextSearch = false
    }
  }

  prepareIndexes() {
    this.indexes = {}
    this.detailFilter = {}
    this.detailStoreBySubcategory = {}
    this.candidateUuidsBySubcategory = {}
    this.detailEnrichmentInFlight = {}

    for (let className of this.systemConfiguration.documentNames) {
      this.indexes[className] = {
        documentName: className,
        search: "",
        index: null,
        store: {},
        build: false,
        worldBuild: false,
        next: undefined,
        workerReady: false,
        buildToken: 0
      }
    }
  }

  prepareDataModels() {
    this.models = {}

    for (const documentName of this.systemConfiguration.documentNames) {
      const modelData = Object.keys(game.model[documentName]).filter(x => !this.systemConfiguration.skipCategories.includes(x))

      for (const key of modelData) {
        const category = this.systemConfiguration.categoryByType(documentName, key)
        if (!this.models[category]) this.models[category] = []
        const langKey = `TYPES.${documentName}.${key}`
        const localized = _loc(langKey)
        this.models[category].push({
          label: localized === langKey ? key : localized,
          selected: false,
          key
        })
      }
    }
    for (let key of Object.keys(this.models)) {
      this.models[key].sort((a, b) => a.label.localeCompare(b.label))
    }
  }

  async _prepareContext(options) {
    // Prepare data models on first context preparation (when i18n is ready)
    if (!this._modelsInitialized) {
      this.prepareDataModels()
      this._modelsInitialized = true
    }
    
    const data = await super._prepareContext(options)
    data.categories = this.translateFilters()
    data.isGM = game.user.isGM
    data.advancedMode = this.advancedFiltering ? "on" : ""
    data.worldIndexed = game.settings.get("dsk", "indexWorldItems") ? "on" : ""
    data.fullTextEnabled = game.settings.get("dsk", "indexDescription") ? "on" : ""
    data.viewMode = DSKItemLibrary.VIEW_MODES.includes(this.viewMode) ? this.viewMode : 'list'
    if (this.advancedFiltering) {
      data.advancedFilter = await this.buildDetailFilter("tbd", this.subcategory)
    }
    return data
  }

  translateFilters() {
    return {
      equipment: this.models?.equipment || [],
      character: this.models?.character || [],
      spell: this.models?.spell || [],
      zoo: this.models?.zoo || [],
      journal: this.models?.journal || []
    }
  }

  async setAdvancedFilters(category = 'none', subcategory = 'none') {
    for (let key in this.models) {
      for (let subkey of this.models[key]) {
        subkey.selected = false;
      }
    }
    const html = $(this.element)
    html.find('.filter[type="checkbox"]').prop('checked', false);
    html.find('.library-filter-chip').removeClass('active');
    let templ = await this.buildDetailFilter('none', 'none')
    html.find('.advancedSearch .groupbox').html(templ);
  }

  async getRandomItems(category, limit) {
    const filteredItems = await this.flattenedResults(this.indexes.Item, '', { tag: category, limit: this.filterLimit });

    const shuffledItems = this.shuffle(filteredItems)
      .slice(0, limit + 5)
      .map(x => this._getStoredObject(this.indexes.Item, x));

    const documents = await Promise.all(shuffledItems.map(x => fromUuid(x.uuid)));
    return documents
      .filter(x => {
        const enchantments = x.getFlag('dsk', 'enchantments');
        return !enchantments || !enchantments.some(enchant => enchant.talisman);
      })
      .slice(0, limit);
  }

  shuffle(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  async findCompendiumItem(search, category, filterCompendium = true) {
    await this.buildItemIndex();

    const query = {
      index: ["name"],
      tag: [category],
    };

    let result = await this.flattenedResults(this.indexes.Item, search, query);
    let items = result.map(x => this._getStoredObject(this.indexes.Item, x));

    if (filterCompendium) {
      items = items.filter(x => x.compendium);
    }

    items.sort((a, b) => {
      const aIsCore = a.compendium?.startsWith('dsk-core') || false;
      const bIsCore = b.compendium?.startsWith('dsk-core') || false;

      if (aIsCore && !bIsCore) return 1;
      if (!aIsCore && bIsCore) return -1;
      return 0;
    });

    return Promise.all(items.map(x => fromUuid(x.uuid)));
  }

  async getCategoryItems(category, asItemData = false, asItem = false) {
    await this.buildItemIndex();
    const indexResults = await this.flattenedResults(this.indexes.Item, '', { tag: [category], limit: this.filterLimit });
    const items = indexResults.map(x => this._getStoredObject(this.indexes.Item, x));

    if (!asItemData && !asItem) return items;

    const documents = await Promise.all(items.map(x => fromUuid(x.uuid)));
    return asItemData ? documents.map(x => x.toObject()) : documents;
  }

  async executeAdvancedFilter(search, indexWrapper, selectSearches, textSearches, booleanSearches, rangeSearches = [], startIndex = 0, returnAll = false, sortFn = null) {
    const store = indexWrapper?.store || indexWrapper?.index?.store;
    if (!store) return [];

    const candidates = indexWrapper?.candidates;
    const values = candidates?.length ? candidates.map(uuid => store[uuid]).filter(Boolean) : Object.values(store);

    const searchLower = search.toLowerCase();
    const filterFunction = (item) => {
      if (searchLower && !item.name.toLowerCase().includes(searchLower)) return false;

      for (const [attr, value, isStrict] of selectSearches) {
        if (isStrict ? item[attr] != value : !item[attr]?.includes(value)) return false;
      }

      for (const [attr, value] of textSearches) {
        if (!item[attr]?.toLowerCase().includes(value)) return false;
      }

      for (const [attr, value] of booleanSearches) {
        if (item[attr] !== value) return false;
      }

      for (const [attr, min, max] of rangeSearches) {
        const val = item[attr];
        if (val < min || val > max) return false;
      }

      return true;
    };

    const allResults = values.filter(filterFunction);
    const sorter = sortFn || ((a, b) => (a.name || '').toLowerCase().localeCompare((b.name || '').toLowerCase()));
    allResults.sort(sorter);
    if (indexWrapper) indexWrapper.matchCount = allResults.length;

    const paginatedResults = returnAll ? allResults : allResults.slice(
      startIndex,
      Math.min(startIndex + this.pageSize, allResults.length)
    );

    if (indexWrapper) {
      indexWrapper.next = startIndex + this.pageSize < allResults.length ?
        startIndex + this.pageSize :
        undefined;
    }

    return paginatedResults;
  }

  collectDetailSearch(htmlElement) {
    const sels = [];
    const inps = [];
    const checkboxes = [];

    htmlElement.find('select').each((_, elem) => {
      const $elem = $(elem);
      const val = $elem.val();
      if (val !== '') {
        sels.push([$elem.attr('name'), val, elem.dataset.notstrict !== 'true']);
      }
    });

    htmlElement.find('input[type="text"]:not(.manualFilter)').each((_, elem) => {
      const $elem = $(elem);
      const val = $elem.val();
      if (val !== '') {
        inps.push([$elem.attr('name'), val.toLowerCase()]);
      }
    });

    htmlElement.find('input[type="checkbox"]:checked:not(.manualFilter)').each((_, elem) => {
      const $elem = $(elem);
      const val = $elem.val();
      if (val !== '') {
        checkboxes.push([$elem.attr('name'), val.toLowerCase() == 'true']);
      }
    });

    return { sels, inps, checkboxes };
  }

  async advancedFilterStuff(documentGroup, page) {
    const dataFilters = $(this.element).find('.detailFilters');
    const subcategory = dataFilters.attr('data-subc');
    const search = this.findIndex(documentGroup).search.toLowerCase();
    if (!subcategory && !search) return [];

    if (subcategory) {
      const indexWrapper = this.detailFilter[subcategory];
      const { sels: selectSearches, inps: textSearches, checkboxes: booleanSearches } = this.collectDetailSearch(dataFilters);
      const startIndex = Number(page) || 0;
      const sortFn = this.viewMode === 'list'
        ? (a, b) => this._compareLibraryRows(a, b, documentGroup)
        : null;

      const all = await this.executeAdvancedFilter(search, indexWrapper, selectSearches, textSearches, booleanSearches, [], 0, true, sortFn);
      const unique = this.filterDuplications(all);
      const result = unique.slice(startIndex, startIndex + this.pageSize);
      if (indexWrapper) {
        indexWrapper.matchCount = unique.length;
        indexWrapper.next = startIndex + this.pageSize < unique.length ? startIndex + this.pageSize : undefined;
      }
      this.resultCounts[documentGroup] = {
        shown: Math.min(startIndex + result.length, unique.length),
        total: unique.length,
      };
      this.setBGImage(result, documentGroup);
      return result;
    } else {
      return await this.filterStuff(documentGroup, page);
    }
  }

  async findEquipmentItemDetailed(search, category, filterCompendium = true) {
    await this.buildDetailFilter('equipment', category);

    let indexWrapper = this.detailFilter[category];

    let result = await this.executeAdvancedFilter(search.search || '', indexWrapper, search.selects || [], search.inputs || [], search.booleans || [], search.rangeSearches || [], 0);
    if (filterCompendium) result = result.filter((x) => x.compendium != '');

    return await Promise.all(result.map((x) => fromUuid(x.uuid)));
  }

  filterDuplications(filteredItems) {
    if (game.settings.get('dsk', 'filterDuplicateItems'))
      filteredItems = [...new Map(filteredItems.map((item) => [`${item.name}_${item.type}`, item])).values()];

    return filteredItems;
  }

  async filterStuff(category, page) {
    const { index, itemType } = this.selectIndex(category);
    if (!index) return [];
    const search = index.search || '';
    const collectTags = this.models[category]?.filter(x => x.selected).map(x => x.key) || [];
    const startIndex = Number(page) || 0;

    let matches = await this._collectMatches(category, index, itemType, search, collectTags);
    matches = this.filterDuplications(matches);

    if (this.viewMode === 'list') {
      this._ensureSortColumn(category);
      const column = this._activeSortColumn(category);
      const direction = this.listSort.direction;
      matches = matches.map((item) => ({
        ...item,
        typeLabel: this.resolveTypeLabel(itemType, item.type),
        compendiumLabel: this.resolveCompendiumLabel(item.compendium),
      }));
      matches.sort((a, b) => ItemLibraryListColumns.compare(a, b, column, direction));
    }

    const pageRows = matches.slice(startIndex, startIndex + this.pageSize);
    index.next = startIndex + this.pageSize < matches.length ? startIndex + this.pageSize : undefined;
    this.resultCounts[category] = {
      shown: Math.min(startIndex + pageRows.length, matches.length),
      total: matches.length,
    };
    this.setBGImage(pageRows, category);
    return pageRows;
  }

  async _collectMatches(category, index, itemType, search, collectTags) {
    if (!search && collectTags.length === 0) {
      const allowed = new Set((this.models[category] || []).map((entry) => entry.key));
      return Object.values(index.store || {}).filter((item) => !allowed.size || allowed.has(item.type));
    }

    const fields = this.systemConfiguration.getSearchFields(itemType, undefined, this.fullTextSearch);
    const searchParams = { ...fields, limit: this.filterLimit };
    if (collectTags.length > 0) searchParams.tag = collectTags;
    const query = collectTags.length > 0 && search === '' ? '' : search;
    const uuids = await this.flattenedResults(index, query, searchParams);
    return uuids.map((uuid) => this._getStoredObject(index, uuid)).filter(Boolean);
  }

  changeTab(tab, group, options) {
    super.changeTab(tab, group, options)
    const input = this.element?.querySelector('.filterBy-search')
    const index = this.findIndex(tab)
    if (input && index) input.value = index.search ?? ''
    this._syncViewButtons()

    let build = Promise.resolve()
    switch (tab) {
      case "character":
      case "spell":
      case "equipment":
        build = this.buildItemIndex()
        break
      case "zoo":
        build = this.buildActorIndex()
        break
      case "journal":
        build = this.buildJournalEntryIndex()
        break
    }

    Promise.resolve(build).then(() => {
      if (this.rendered && this.element?.querySelector('.tab.active')?.dataset.tab === tab) this.filterItems(tab)
    })
  }

  setBGImage(filterdItems, category) {
    $(this.element).find(`[data-tab="${category}"] .libcontainer`)[`${filterdItems.length ? "remove" : "add"}Class`]("libraryImg")
  }

  async getItemTemplate(filteredItems, category) {
    const { itemType } = this.selectIndex(category)
    const items = filteredItems.filter(Boolean).map((item) => ({
      ...item,
      compendiumLabel: item.compendiumLabel || this.resolveCompendiumLabel(item.compendium),
      typeLabel: item.typeLabel || this.resolveTypeLabel(itemType, item.type),
    }))

    if (this.viewMode === 'list') {
      const columns = this.getListColumns(category).map((col) => ({
        ...col,
        sorted: this.listSort.column === col.id,
        sortDir: this.listSort.direction,
      }))
      for (const item of items) {
        for (const col of columns) {
          if (col.id === 'name' || col.id === 'type') continue
          const raw = item[col.id]
          if (col.id === 'price') item.canPay = Number(raw) > 0
          item[col.id] = raw === undefined || raw === null || raw === '' ? '-' : String(raw)
        }
      }
      return await renderTemplate('systems/dsk/templates/system/libraryItemList.hbs', { items, columns })
    }

    return await renderTemplate('systems/dsk/templates/system/libraryItem.hbs', { items })
  }

  async renderResult(filteredItems, category, isPaged) {
    const searchResult = $(this.element).find(`[data-tab="${category}"] .searchResult`)
    if (!searchResult.length) return
    searchResult.find('.loader').remove()
    searchResult.attr('data-view-mode', this.viewMode)
    const html = await this.getItemTemplate(filteredItems, category)

    if (this.viewMode === 'list') {
      if (!isPaged) searchResult.html(html)
      else searchResult.find('.library-list-table tbody').append($(html).find('tbody').children())
    } else {
      let resultField = searchResult.find('.item-list')
      if (!resultField.length) {
        searchResult.html('<ul class="item-list"></ul>')
        resultField = searchResult.find('.item-list')
      }
      const innerhtml = $(html)
      if (!isPaged) resultField.html(innerhtml)
      else resultField.append(innerhtml)
    }

    this.updateResultCount(category)
  }

  async filterItems(documentGroup, page) {
    if (!documentGroup || !this.element) return [];
    const generation = (this._filterGeneration = (this._filterGeneration || 0) + 1);
    const filteredItems = this.advancedFiltering && documentGroup != "journal" ?
      await this.advancedFilterStuff(documentGroup, page) :
      await this.filterStuff(documentGroup, page);
    if (generation !== this._filterGeneration || !this.element) return filteredItems;
    await this.renderResult(filteredItems, documentGroup, page);
    return filteredItems;
  }

  getListColumns(category) {
    const selected = this.models[category]?.filter((entry) => entry.selected).map((entry) => entry.key) || [];
    return ItemLibraryListColumns.columnsFor(category, selected);
  }

  _ensureSortColumn(category) {
    const columns = this.getListColumns(category);
    if (!columns.some((col) => col.id === this.listSort.column)) {
      this.listSort = { column: 'name', direction: 'asc' };
    }
    return columns;
  }

  _activeSortColumn(category) {
    const columns = this.getListColumns(category);
    return columns.find((col) => col.id === this.listSort.column) || columns[0];
  }

  _compareLibraryRows(a, b, category) {
    const { itemType } = this.selectIndex(category);
    if (!a.typeLabel) a.typeLabel = this.resolveTypeLabel(itemType, a.type);
    if (!b.typeLabel) b.typeLabel = this.resolveTypeLabel(itemType, b.type);
    this._ensureSortColumn(category);
    return ItemLibraryListColumns.compare(a, b, this._activeSortColumn(category), this.listSort.direction);
  }

  _syncViewButtons() {
    if (!this.element) return;
    for (const button of this.element.querySelectorAll('[data-action="selectLibraryView"]')) {
      button.setAttribute('aria-pressed', button.dataset.view === this.viewMode ? 'true' : 'false');
    }
    for (const result of this.element.querySelectorAll('.searchResult')) {
      result.dataset.viewMode = this.viewMode;
    }
  }

  updateResultCount(category) {
    const el = this.element?.querySelector('[data-result-count]');
    if (!el) return;
    const counts = this.resultCounts[category];
    if (!counts?.total) {
      el.textContent = '';
      return;
    }
    el.textContent = _loc('dsk.Library.resultCount', { shown: counts.shown, total: counts.total });
  }

  resolveCompendiumLabel(packId) {
    if (!packId) return _loc('dsk.Library.worldItem');
    return game.packs.get(packId)?.metadata?.label || packId;
  }

  resolveTypeLabel(documentName, type) {
    if (!type || type === 'JournalEntry') return _loc('Journal');
    const langKey = `TYPES.${documentName}.${type}`;
    const localized = _loc(langKey);
    return localized === langKey ? type : localized;
  }

  async buildEquipmentIndex() {
    await this.buildItemIndex()
  }

  async buildItemIndex() {
    await this._createIndex("Item", game.items)
  }

  async buildActorIndex() {
    await this._createIndex("Actor", game.actors)
  }

  async buildJournalEntryIndex() {
    await this._createIndex("JournalEntry", game.journal)
  }

  async _createIndex(documentName, worldItems) {
    const index = this.findIndex(documentName);
    if (!index || index.complete) return;
    if (index.buildPromise && !index.abortController?.signal.aborted) return index.buildPromise;

    index.abortController?.abort();
    const controller = new AbortController();
    index.abortController = controller;
    const previous = index.buildPromise;

    index.build = true;
    index.buildPromise = (async () => {
      if (previous) await previous.catch(() => {});
      if (controller.signal.aborted || index.complete) return;
      await this._populateIndex(documentName, worldItems, controller.signal);
    })().finally(() => {
      if (index.abortController === controller) {
        index.build = false;
        index.buildPromise = undefined;
      }
    });

    return index.buildPromise;
  }

  async _populateIndex(documentName, worldItems, signal) {
    const index = this.findIndex(documentName);
    if (!index || index.complete || signal.aborted) return;

    this.indexLoader?.resume();
    index.seenPacks = index.seenPacks || new Set();
    const progress = ui.notifications.info('dsk.Library.loading', { format: { item: "" }, progress: true });
    const activeTab = this.element?.querySelector('.tab.active')?.dataset.tab;
    const activeType = activeTab ? this.selectIndex(activeTab).itemType : undefined;
    if (activeTab && activeType === documentName) this.showLoading(activeTab);

    try {
      const packs = game.packs.filter(p =>
        p.documentName === documentName &&
        (game.user.isGM || p.visible)
      );

      if (!index.workerReady) {
        if (!this.indexLoader?.enabled) {
          ui.notifications.error('DSK | ItemLibrary: Worker indexing unavailable');
          return;
        }

        index.store = {};
        index.seenPacks = new Set();
        index.buildToken = this.indexLoader?.bumpBuildToken?.() || (index.buildToken + 1);
        const fields = this.systemConfiguration.getSearchFields(documentName, undefined, this.fullTextSearch).index;
        await this.indexLoader.reset({ documentName, token: index.buildToken });
        if (signal.aborted) return;
        const ok = await this.indexLoader.ensureIndex({
          documentName,
          fields,
          fullTextSearch: this.fullTextSearch,
          token: index.buildToken
        });
        if (signal.aborted) return;
        index.workerReady = !!ok;
        if (!index.workerReady) {
          ui.notifications.error('DSK | ItemLibrary: Worker indexing failed');
          return;
        }

      }

      if (!index.worldBuild) {
        await this.indexWorldItems(worldItems, documentName, signal);
        if (signal.aborted) return;
      }

      progress.update({
        message: 'dsk.Library.loading',
        format: { item: "world items" },
        pct: 0.1
      });
      await this._refreshVisibleResults(documentName);
      if (signal.aborted) return;

      const pending = packs.filter(p => !index.seenPacks.has(p.collection));
      const percentage = 0.9 / Math.max(packs.length, 1);
      let completedCount = packs.length - pending.length;

      for (const p of pending) {
        if (signal.aborted || this.indexLoader?.paused) return;
        try {
          const documents = await this._documentsForPack(p, documentName, signal);
          if (signal.aborted || this.indexLoader?.paused) return;
          await this._indexDocumentList(documents, documentName, index, signal);
          if (signal.aborted || this.indexLoader?.paused) return;
          index.seenPacks.add(p.collection);
          completedCount++;
          progress.update({
            message: 'dsk.Library.loading',
            format: { item: `${p.metadata.label} (${p.metadata.id})` },
            pct: 0.1 + (completedCount * percentage)
          });
          await this._yield();
          await this._refreshVisibleResults(documentName);
        } catch (err) {
          if (signal.aborted) return;
          console.warn(`DSK | ItemLibrary: failed to index pack ${p.collection}`, err);
        }
      }

      if (signal.aborted || this.indexLoader?.paused) return;
      index.complete = true;
      progress.update({ message: 'dsk.Library.loading', format: { item: "" }, pct: 1 });
      await this._refreshVisibleResults(documentName);
    } finally {
      if (this.element) this.element.querySelectorAll('.loader').forEach((node) => node.remove());
      if (signal.aborted) progress.remove?.();
    }
  }

  async _documentsForPack(pack, documentName, signal) {
    if (signal?.aborted) return [];
    if (documentName === "Actor") {
      const fields = SearchDocument.indexFieldsFor("Actor", { fullTextSearch: this.fullTextSearch });
      await pack.getIndex({ fields });
      if (signal?.aborted) return [];
      return SearchDocument.fromPackIndex(pack);
    }
    if (documentName === "JournalEntry") return pack.getDocuments();
    const types = Object.keys(game.system.documentTypes.Item).filter(x => x != "information");
    return pack.getDocuments({ type__in: types });
  }

  async _indexDocumentList(documents, documentName, index, signal) {
    const list = SearchDocument.asList(documents);
    if (!list.length || !index?.workerReady) return;

    const batch = [];
    const batchSize = 200;
    for (const item of list) {
      if (signal?.aborted || this.indexLoader?.paused) return;
      const so = SearchDocument.toSearchableObject(item, item.documentName || documentName);
      index.store[so.uuid] = so;
      batch.push(so);

      if (batch.length >= batchSize) {
        await this.indexLoader.addBatch({ documentName, batch: batch.slice(), token: index.buildToken });
        batch.length = 0;
        await this._yield();
      }
    }

    if (batch.length && !signal?.aborted && !this.indexLoader?.paused) {
      await this.indexLoader.addBatch({ documentName, batch: batch.slice(), token: index.buildToken });
    }
  }

  _yield() {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  async _refreshVisibleResults(documentName) {
    if (!this.rendered || !this.element) return;
    const tab = this.element.querySelector('.tab.active')?.dataset.tab;
    if (!tab) return;
    const { index, itemType } = this.selectIndex(tab);
    if (!index || itemType !== documentName) return;
    if (Number(index.next) > this.pageSize) return;
    await this.filterItems(tab);
  }

  subcategoryFields(subcategory) {
    let field = ['name', 'type'];
    const attrs = ADVANCEDFILTERS[subcategory] || [];
    for (let attr of attrs) {
      field.push(attr.attr);
    }
    return field;
  }

  async indexWorldItems(worldItems, documentName, signal) {
    const wrapper = this.findIndex(documentName);
    if (game.settings.get('dsk', 'indexWorldItems')) {
      await this._indexDocumentList(worldItems.filter(x => x.visible), documentName, wrapper, signal);
    }
    if (!signal?.aborted) wrapper.worldBuild = true;
  }

  selectIndex(category) {
    let itemType = 'Item';
    switch (category) {
      case 'Actor':
      case 'zoo':
        itemType = 'Actor';
        break;
      case 'JournalEntry':
      case 'journal':
        itemType = 'JournalEntry';
        break;
    }
    return { index: this.indexes[itemType], itemType };
  }

  async flattenedResults(index, search, args) {
    if (!this.indexLoader?.enabled || !index?.workerReady) return [];
    const token = index.buildToken;
    const res = await this.indexLoader.search({
      documentName: index.documentName,
      query: search,
      args,
      token
    });
    if (index.buildToken !== token) return [];
    return res;
  }

  _getStoredObject(indexWrapper, uuid) {
    return indexWrapper?.store?.[uuid];
  }

  async createDetailIndex(category, subcategory) {
    if (this.detailEnrichmentInFlight?.[subcategory]) return this.detailEnrichmentInFlight[subcategory];
    if (this.detailFilter[subcategory]) return;

    const promise = this._createDetailIndexInternal(category, subcategory);
    this.detailEnrichmentInFlight[subcategory] = promise;
    try {
      return await promise;
    } finally {
      delete this.detailEnrichmentInFlight[subcategory];
    }
  }

  async _createDetailIndexInternal(category, subcategory) {
    const { itemType } = this.selectIndex(category);
    if (itemType === 'Item') await this.buildItemIndex();
    else if (itemType === 'Actor') await this.buildActorIndex();

    this.detailStoreBySubcategory[subcategory] = this.detailStoreBySubcategory[subcategory] || {};

    const { index } = this.selectIndex(category);
    const catName = _loc(`TYPES.${itemType}.${subcategory}`);
    const progress = ui.notifications.info('dsk.Library.loading', { format: { item: catName }, progress: true });
    const target = $(this.element).find(`*[data-tab="${category}"]`);

    target.find('.searchResult ul').html('');
    this.showLoading(target, category);

    this.detailFilter[subcategory] = {
      search: "",
      store: this.detailStoreBySubcategory[subcategory],
      candidates: [],
      next: undefined
    };

    // Fill world items directly (cheap) and cache.
    if (game.settings.get('dsk', 'indexWorldItems')) {
      const worldStuff = itemType === 'Item' ? game.items : game.actors;
      for (const doc of worldStuff.filter(x => x.visible && x.type === subcategory)) {
        const enriched = AdvancedSearchDocument.toSearchableObject(doc, subcategory);
        this.detailStoreBySubcategory[subcategory][enriched.uuid] = enriched;
      }
    }

    progress.update({ message: 'dsk.Library.loading', format: { item: catName }, pct: 0.1 });
    const uuids = await this.flattenedResults(index, '', { tag: [subcategory], limit: this.filterLimit });
    this.candidateUuidsBySubcategory[subcategory] = uuids;
    this.detailFilter[subcategory].candidates = uuids;

    const BATCH_SIZE = 25;
    const compendiumUuids = uuids.filter(uuid => uuid.startsWith('Compendium'));
    const totalBatches = Math.ceil(compendiumUuids.length / BATCH_SIZE);

    for (let i = 0; i < totalBatches; i++) {
      const batchUuids = compendiumUuids.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
      const missingUuids = batchUuids.filter(uuid => !this.detailStoreBySubcategory[subcategory][uuid]);
      const batchItems = await Promise.all(missingUuids.map(uuid => fromUuid(uuid)));

      for (const item of batchItems.filter(Boolean)) {
        const enriched = AdvancedSearchDocument.toSearchableObject(item, subcategory);
        this.detailStoreBySubcategory[subcategory][enriched.uuid] = enriched;
      }

      const progressPct = Math.min(0.1 + 0.8 * ((i + 1) / totalBatches), 0.9);
      progress.update({
        message: 'dsk.Library.loading',
        format: { item: `${catName} (${Math.min((i + 1) * BATCH_SIZE, compendiumUuids.length)}/${compendiumUuids.length})` },
        pct: progressPct
      });

      if (i < totalBatches - 1) {
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }

    this.hideLoading(target, category);
    progress.update({ message: 'dsk.Library.loading', format: { item: catName }, pct: 1 });
  }

  async buildDetailFilter(category, subcategory, savedSettings = undefined) {
    if (category === 'none') {
      return `<p>${_loc('dsk.Library.selectAdvanced')}</p>`;
    }

    const indexPromise = this.createDetailIndex(category, subcategory);
    const fields = duplicate(ADVANCEDFILTERS[subcategory] || []);

    if (savedSettings) {
      const settingsMap = {
        'select': savedSettings.selects,
        'text': savedSettings.inputs,
        'checkbox': savedSettings.booleans
      };

      for (const field of fields) {
        const settingsArray = settingsMap[field.type];
        if (settingsArray) {
          const setting = settingsArray.find(x => x[0] === field.attr);
          if (setting) field.value = setting[1];
        }
      }
    }

    const template = await renderTemplate(
      'systems/dsk/templates/system/detailFilter.hbs',
      { fields, subcategory }
    );
    await indexPromise;
    return template;
  }

  itemDragStart(ev) {
    ev.stopPropagation()
    $(this.element).animate({ opacity: 0.2 }, 100);
    const dragTarget = ev.target.closest("[data-uuid]") || ev.target;
    const uuid = dragTarget?.dataset?.uuid
    if (!uuid) return
    const pay = dragTarget?.dataset?.pay
    const { type } = foundry.utils.parseUuid(uuid);
    ev.dataTransfer.setData("text/plain", JSON.stringify({ type, uuid, dragSource: "itemlibrary", pay }));
    dragTarget.addEventListener("dragend", () => {
      window.setTimeout(() => $(this.element).animate({ opacity: 1 }, 300, () => $(this.element).css({ pointerEvents: "" })))
    }, { once: true });
  }

  async _onRender(context, options) {
    await super._onRender(context, options);

    const html = $(this.element)
    const source = this
    html.find(".library-filter-chip")
      .off(".categorySelect")
      .on("click.categorySelect", (ev) => this._onCategoryChipClick(ev))
      .on("contextmenu.categorySelect", (ev) => this._onCategoryChipMenu(ev));
    html.find('.changeSettings').on('click', (ev) => this.onChangeSetting(ev))
    html.find(".filterBy-search").on('keyup input search', ev => this._onFilterBySearch(ev))
    html.on("mousedown", ".searchResult .browser-item", ev => this._onItemNameClick(ev))
    html.on("mouseenter", ".searchResult .browser-item", ev => this._onItemHover(ev))
    html.on('click', ".searchResult .browser-item", ev => this._openItem(ev))
    this.element.addEventListener("dragstart", this.itemDragStart.bind(this));
    html.find('.scrollable, .window-content').on('scroll.infinit', ev => foundry.utils.debounce(this._infiniteScroll(ev, source), 100));
    this.element.addEventListener("dragover", ev => this._onDragOver(ev));
    
    html.on('change', '.detailFilters input, .detailFilters select', () => {
      const category = $(this.element).find('.tab.active')[0].dataset.tab;

      if (this.advancedFiltering) {
        const dataFilters = $(this.element).find('.detailFilters');
        const subcategory = dataFilters.attr('data-subc');
        if (subcategory && this.detailFilter[subcategory]) {
          this.detailFilter[subcategory].next = undefined;
        }
      }

      this._debouncedFilterItems(category);
    });

    await this._initPromise;
    const tab = this.element.querySelector('.tab.active')?.dataset.tab || 'equipment';
    this.buildItemIndex().then(() => {
      if (this.rendered) this.filterItems(tab);
    });
  }

  async _openItem(ev) {
    const uuid = $(ev.currentTarget).data("uuid")
    const item = await fromUuid(uuid)
    if (!item) {
      ui.notifications.warn(_loc("dsk.DSKError.notFound"))
      return
    }
    item.sheet.render(true)
  }

  async _onItemHover(ev) {
    const uuid = ev.currentTarget.dataset.uuid;
    const item = await fromUuid(uuid);

    if (!item) return
    if (item.documentName == "JournalEntry") return

    await SheetTooltip.showItem(ev.currentTarget, item)
  }

  _infiniteScroll(ev, source) {
    const log = $(ev.target);
    const pct = (log.scrollTop() + log.innerHeight()) >= log[0].scrollHeight - 100;

    if (!pct) return;

    const category = $(this.element).find('.tab.active')[0].dataset.tab;

    if (source.advancedFiltering) {
      const dataFilters = $(source.element).find('.detailFilters');
      const subcategory = dataFilters.attr('data-subc');

      if (subcategory && source.detailFilter[subcategory]?.next) {
        source.filterItems.call(source, category, source.detailFilter[subcategory].next);
      } else {
        const documentName = source.systemConfiguration.documentNameFromGroup(category);
        if (source.indexes[documentName]?.next) {
          source.filterItems.call(source, category, source.indexes[documentName].next);
        }
      }
    } else {
      const documentName = source.systemConfiguration.documentNameFromGroup(category);
      if (source.indexes[documentName]?.next) {
        source.filterItems.call(source, category, source.indexes[documentName].next);
      }
    }
  }

  async _onItemNameClick(ev) {
    const uuid = ev.currentTarget.dataset.uuid
    const item = await fromUuid(uuid)
    if (ev.button == 2) DSKUtility.showArtwork(item)
  }

  findIndex(category) {
    return this.selectIndex(category).index
  }

  _onFilterBySearch(ev) {
    const category = $(this.element).find('.tab.active')[0].dataset.tab
    this.findIndex(category).search = ev.currentTarget.value

    if (this.advancedFiltering) {
      const dataFilters = $(this.element).find('.detailFilters');
      const subcategory = dataFilters.attr('data-subc');
      if (subcategory && this.detailFilter[subcategory]) {
        this.detailFilter[subcategory].next = undefined;
      }
    }

    this._debouncedFilterItems(category);
  }

  _onCategoryChipClick(ev) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    return this._applyCategorySelection(ev.currentTarget, true);
  }

  _onCategoryChipMenu(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    return this._applyCategorySelection(ev.currentTarget, false);
  }

  /**
   * Left click keeps only this category. Right click adds or removes it.
   * @param {HTMLElement} chip
   * @param {boolean} exclusive
   */
  async _applyCategorySelection(chip, exclusive) {
    const input = chip.querySelector("input.filter");
    const tab = chip.closest(".tab")?.dataset.tab;
    const models = tab ? this.models[tab] : undefined;
    const type = input?.dataset.type;
    if (!input || !models || !type) return;

    const clicked = models.find((entry) => entry.key === type);
    if (!clicked) return;

    if (exclusive) {
      const alreadyExclusive = clicked.selected && models.every((entry) => entry === clicked || !entry.selected);
      if (alreadyExclusive) return;
      for (const entry of models) entry.selected = entry === clicked;
    } else {
      clicked.selected = !clicked.selected;
    }

    this._syncCategoryChips(tab);

    const index = this.findIndex(tab);
    if (index) index.next = undefined;
    const scroller = this.element.querySelector(`.tab[data-tab="${tab}"] .dsk-choice-browser__results`);
    if (scroller) scroller.scrollTop = 0;

    if (this.advancedFiltering) {
      await this._syncAdvancedCategory(input.dataset.category || tab, type, clicked.selected, models);
    }

    await this.filterItems(tab);
  }

  _syncCategoryChips(tab) {
    const root = this.element?.querySelector(`.tab[data-tab="${tab}"] .filterCategories`);
    if (!root) return;
    const models = this.models[tab] || [];
    for (const box of root.querySelectorAll("input.filter")) {
      const selected = !!models.find((entry) => entry.key === box.dataset.type)?.selected;
      box.checked = selected;
      box.closest(".library-filter-chip")?.classList.toggle("active", selected);
    }
  }

  async _syncAdvancedCategory(category, type, selected, models) {
    const dataFilters = $(this.element).find(".detailFilters");
    const subcategory = dataFilters.attr("data-subc");
    if (subcategory && this.detailFilter[subcategory]) {
      this.detailFilter[subcategory].next = undefined;
    }

    let focus = type;
    if (!selected) {
      if (subcategory !== type) return;
      focus = models.find((entry) => entry.selected)?.key;
    }

    const template = focus
      ? await this.buildDetailFilter(category, focus)
      : await this.buildDetailFilter("none", "none");
    $(this.element).find(".advancedSearch .groupbox").html(template);
  }

  _tearDown(options) {
    super._tearDown(options);
    for (let key in this.indexes) {
      this.indexes[key].abortController?.abort();
      if (this.indexes[key].observer) {
        this.indexes[key].observer.disconnect();
        this.indexes[key].observer = undefined;
      }
    }
    this.indexLoader?.pause();
    for (let key in this.detailFilter) {
      if (this.detailFilter[key].observer) {
        this.detailFilter[key].observer.disconnect();
        this.detailFilter[key].observer = undefined;
      }
    }
  }

  _onDragOver(ev) {
    if (ev.dataTransfer?.types.includes("dragSource"))
      $(this.element).css({ pointerEvents: "none" });
  }

  /**
   * Show an index-building spinner.
   * @param {string|JQuery|HTMLElement} targetOrCategory
   * @param {string} [category]
   */
  showLoading(targetOrCategory, category) {
    if (!this.element) return;

    const hasTarget = targetOrCategory && typeof targetOrCategory === 'object' && (targetOrCategory instanceof HTMLElement || targetOrCategory.jquery);
    const target = hasTarget ? $(targetOrCategory) : $(this.element);
    const effectiveCategory = hasTarget ? category : targetOrCategory;

    try {
      if (typeof effectiveCategory === 'string') this.setBGImage([1], effectiveCategory);
      const loading = $(`<div class="loader"><i class="fa fa-4x fa-spinner fa-spin"></i>${_loc('dsk.Library.buildingIndex')}</div>`);
      const mount = typeof effectiveCategory === 'string'
        ? target.find(`[data-tab="${effectiveCategory}"] .searchResult`)
        : target.find('.searchResult');
      loading.appendTo(mount.length ? mount : target.find('.searchResult'));
    } catch (e) {
    }
  }

  /**
   * Hide the index-building spinner.
   * @param {string|JQuery|HTMLElement} targetOrCategory
   * @param {string} [category]
   */
  hideLoading(targetOrCategory, category) {
    if (!this.element) return;

    const hasTarget = targetOrCategory && typeof targetOrCategory === 'object' && (targetOrCategory instanceof HTMLElement || targetOrCategory.jquery);
    const target = hasTarget ? $(targetOrCategory) : $(this.element);
    const effectiveCategory = hasTarget ? category : targetOrCategory;

    try {
      if (typeof effectiveCategory === 'string') this.setBGImage([], effectiveCategory);
      target.find('.loader').remove();
    } catch (e) {
    }
  }

  // Static action handlers
  static _toggleAdvancedMode(ev, target) {
    this.advancedFiltering = !this.advancedFiltering
    target.classList.toggle("on", this.advancedFiltering)
    target.setAttribute("aria-pressed", this.advancedFiltering ? "true" : "false")
    if (this.advancedFiltering) {
      $(this.element).find('.advancedSearch').fadeIn()
      this.setAdvancedFilters()
    } else {
      $(this.element).find('.advancedSearch').fadeOut()
    }
  }

  static _toggleWorldIndex(ev, target) {
    const next = !game.settings.get("dsk", "indexWorldItems")
    game.settings.set("dsk", "indexWorldItems", next)
    target.classList.toggle("on", next)
    target.setAttribute("aria-pressed", next ? "true" : "false")
  }

  static _fulltextsearch(ev, target) {
    const next = !game.settings.get("dsk", "indexDescription")
    game.settings.set("dsk", "indexDescription", next)
    target.classList.toggle("on", next)
    target.setAttribute("aria-pressed", next ? "true" : "false")
  }

  static _selectLibraryView(ev, target) {
    const view = target.dataset.view
    if (!DSKItemLibrary.VIEW_MODES.includes(view) || this.viewMode === view) return
    this.viewMode = view
    this._syncViewButtons()
    const tab = this.element.querySelector('.tab.active')?.dataset.tab
    if (!tab) return
    const index = this.findIndex(tab)
    if (index) index.next = undefined
    this.filterItems(tab)
  }

  static _sortListColumn(ev, target) {
    const column = target.dataset.sortCol
    if (!column || target.dataset.sortable !== 'true') return
    if (this.listSort.column === column) {
      this.listSort.direction = this.listSort.direction === 'asc' ? 'desc' : 'asc'
    } else {
      this.listSort = { column, direction: 'asc' }
    }
    const tab = this.element.querySelector('.tab.active')?.dataset.tab
    if (!tab) return
    const index = this.findIndex(tab)
    if (index) index.next = undefined
    this.filterItems(tab)
  }

  static async _filterChange(ev, target) {
    const tab = $(this.element).find('.tab.active')
    const category = tab.attr("data-tab")
    this.filterItems(category);
  }

  static async _filterItem(ev, target) {
    const tab = $(target).closest('.tab')
    const category = tab.attr("data-tab")
    const subcategory = $(target).attr("data-type")
    const isChecked = $(target).is(":checked")
    if (this.advancedFiltering && isChecked) {
      this.setAdvancedFilters()
      this.subcategory = subcategory
      $(target).prop("checked", isChecked)
      $(this.element).find('.advancedSearch .groupbox').html(await this.buildDetailFilter(category, subcategory))
    }
    const model = this.models[category]?.find(x => x.key === subcategory);
    if (model) model.selected = isChecked;
    this.filterItems(category);
  }

  static _itemName(ev, target) {
    if (ev.button == 2) {
      DSKUtility.showArtwork(this.getItemFromHTML(ev))
    } else {
      this.getItemFromHTML(ev).render()
    }
  }

  static _showDetails(ev, target) {
    const tab = $(target).attr("data-btn")
    $(target).find('i').toggleClass("fa-caret-left fa-caret-right")
    $(this.element).find(`.${tab} .detailBox`).toggleClass("dskhidden")
  }

  static _tabClick(ev, target) {
    const tabName = target.dataset.tab
    if (tabName === "journal") {
      this.buildJournalEntryIndex()
    } else if (tabName === "zoo") {
      this.buildActorIndex()
    }
  }
}
