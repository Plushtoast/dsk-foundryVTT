import ADVANCEDFILTERS from "./itemlibrary_advanced_filters.js";
import ItemLibraryListColumns from "./listColumns.js";

export default class SearchDocument {
  static cachedKeys = {
    Item: {},
    Actor: {},
  }

  static getSearchFields(documentName, type) {
    const cached = this.cachedKeys[documentName][type]

    if (!cached) {
      const fields = ["name", "img", "type"]
      const descriptionKey = game.dsk.itemLibrary?.fullTextSearch ? this.getDescriptionKey(documentName, type) : undefined
      this.cachedKeys[documentName][type] = { fields, descriptionKey }
    }

    return this.cachedKeys[documentName][type]
  }

  static getDescriptionKey(documentName, type) {
    switch (documentName) {
      case 'Actor':
      case 'Item':
        return 'system.description.value'
      default:
        return 'description.value'
    }
  }

  static packOf(item) {
    if (item?.pack) return item.pack;
    if (typeof item?.uuid === 'string' && item.uuid.startsWith('Compendium.')) {
      const parts = item.uuid.split('.');
      if (parts.length >= 4) return `${parts[1]}.${parts[2]}`;
    }
    return '';
  }

  static toJournalSearchableObject(item) {
    return {
      uuid: item.uuid,
      name: item.name,
      compendium: this.packOf(item),
      img: 'systems/dsk/icons/categories/DSK-Auge.webp',
      type: 'JournalEntry',
      description: item.pages.map(x => x.text?.content).join(" ")
    }
  }

  static toSearchableObject(item, documentName) {
    if (documentName === "JournalEntry") return this.toJournalSearchableObject(item);

    const { descriptionKey, fields } = this.getSearchFields(documentName, item.type);
    const object = {
      uuid: item.uuid,
      compendium: this.packOf(item)
    };

    Object.assign(object, ItemLibraryListColumns.readGlance(item));

    if (descriptionKey) {
      object.description = foundry.utils.getProperty(item, descriptionKey) || "";
    }

    for (const field of fields) {
      object[field] = foundry.utils.getProperty(item, field) || "";
    }

    return object;
  }
}

export class AdvancedSearchDocument extends SearchDocument {
  static toSearchableObject(item, subcategory) {
    const object = super.toSearchableObject(item, item.documentName)

    const attrs = ADVANCEDFILTERS[subcategory] || [];
    for (let attr of attrs) {
      object[attr.attr] = attr.attr.split('.').reduce((prev, cure) => {
        return prev[cure] === undefined ? {} : prev[cure];
      }, item.system);
    }
    return object;
  }
}
