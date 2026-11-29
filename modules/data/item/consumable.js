import { ItemDataModel } from '../baseitem.js';
import DescriptionTemplate from './templates/description.js';
import EquipmentTemplate from './templates/equipment.js';
import ObfuscableTemplate from './templates/obfuscable.js';
import DSK from '../../config/config-dsk.js';

const { StringField, NumberField } = foundry.data.fields;

/**
 * DataModel for Consumable items
 */
export default class ConsumableData extends ItemDataModel.mixin(
  DescriptionTemplate,
  EquipmentTemplate,
  ObfuscableTemplate
) {
  static defineSchema() {
    return this.mergeSchema(super.defineSchema(), {
      category: new NumberField({
        initial: 0,
        choices: DSK.consumableCategories,
        label: 'dsk.equipmentType'
      }),
      price: new StringField({ initial: '0', label: 'dsk.price' }),
      ingredients: new StringField({ initial: '', label: 'dsk.consumable.ingredients' }),
      effect0: new StringField({ initial: '', label: 'dsk.consumable.effect' }),
      effect1: new StringField({ initial: '', label: 'dsk.consumable.effect' }),
      effect2: new StringField({ initial: '', label: 'dsk.consumable.effect' }),
      qs: new NumberField({
        initial: 0,
        choices: DSK.qsOptions,
        label: 'dsk.consumable.qs.label'
      }),
      difficulty: new NumberField({ initial: 0, label: 'dsk.consumable.difficulty' }),
    });
  }

  static chatData(data, name) {
    return [
      { key: 'dsk.category', val: data.category },
      { key: 'dsk.QL', val: data[`effect${data.qs}`] },
    ];
  }

  /**
   * Prepare the item for display in an embedded sheet (actor sheet)
   * @returns {Object} The prepared item data
   */
  prepareEmbeddedItemSheet() {
    const item = super.prepareEmbeddedItemSheet();
    this.constructor._prepareItemStructure(item);
    item.system.preparedWeight = this.parent.system.preparedWeight;
    this._setOnUseEffect(item);
    return item;
  }

  /**
   * Migrate old shield size values to new ones
   * @param {Object} source - The source data
   */
  static _migrateData(source, options, _state) {
    //super._migrateData(source, options, _state);

    if (source.price == null) {
      source.price = '0';
    } else if (typeof source.price !== 'string') {
      source.price = String(source.price);
    }
  }
}
