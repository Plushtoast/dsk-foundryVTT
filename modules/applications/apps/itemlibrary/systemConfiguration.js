import DSK from "../../../config/config-dsk.js";
const { renderTemplate } = foundry.applications.handlebars;

export default class DSKSystemConfiguration {
  static hasDescription = {
    "Item": {
      default: "system.description.value"
    },
    "Actor": {
      default: "system.description.value"
    },
    "JournalEntry": {
      default: "description"
    }
  }

  static documentGroups = { "equipment": 0, "character": 0, "spell": 0, "zoo": 1, "journal": 2 }
  static documentNames = ["Item", "Actor", "JournalEntry"]

  static skipCategories = ["base", "information", "effectwrapper"]

  static initialize() {
    // Can be extended later
  }

  static documentNameFromGroup(documentGroup) {
    return this.documentNames[this.documentGroups[documentGroup]]
  }

  static categoryByType(documentName, type) {
    switch (documentName) {
      case "Item":
        if (DSK.equipmentCategories.has(type) || ["poison"].includes(type)) return "equipment"
        if (DSK.magicCategories.has(type)) return "spell"
        return "character"
      case "Actor":
        return "zoo"
      default:
        return "journal";
    }
  }

  static getDescription(item) {
    const descriptionKey = this.getDescriptionKey(item)
    return descriptionKey ? foundry.utils.getProperty(item, descriptionKey) : ""
  }

  static getDescriptionKey(item) {
    return foundry.utils.getProperty(this.hasDescription, `${item.documentName}.${item.type}`) || foundry.utils.getProperty(this.hasDescription, `${item.documentName}.default`)
  }

  static async renderTooltip(item, fullTextSearch) {
    const description = this.getDescription(item, fullTextSearch)
    const langKey = `TYPES.${item.documentName}.${item.type}`
    const localized = _loc(langKey)
    const type = localized === langKey ? item.type : localized
    let typeDetails = ""
    if (item.documentName === "Item" && item.type) {
      const templatePath = `systems/dsk/templates/items/browse/item_${item.type}.hbs`
      try {
        typeDetails = await renderTemplate(templatePath, { item })
      } catch (e) {
        typeDetails = ""
      }
    }
    return await renderTemplate("systems/dsk/templates/system/itemHover.hbs", { item, description, type, typeDetails })
  }

  static getSearchFields(documentName, type, fullTextSearch) {
    const fields = { index: ["name"] }

    if (fullTextSearch) {
      const descriptionKey = this.getDescriptionKey({ documentName, type })
      if (descriptionKey) fields.index.push("description")
    }
    return fields
  }
}
