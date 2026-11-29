// Same physical types as DSK.equipmentCategories, plus consumables. Kept local so this
// module can run under node without Foundry's CONFIG.
const GEAR_TYPES = new Set([
  'meleeweapon',
  'rangeweapon',
  'equipment',
  'ammunition',
  'armor',
  'poison',
  'consumable',
]);
const DAMAGE_TYPES = new Set(['meleeweapon', 'rangeweapon', 'ammunition']);
const PROTECTION_TYPES = new Set(['armor']);

/**
 * Table columns and glance numbers for the item library.
 * Kept free of Foundry globals so sort order can be tested under node.
 */
export default class ItemLibraryListColumns {
  static columnsFor(tab, selectedTypes = []) {
    const columns = [
      { id: 'name', label: 'Name', sortable: true, sortType: 'string' },
      { id: 'type', label: 'Type', sortable: true, sortType: 'string' },
    ];
    if (tab !== 'equipment') return columns;

    const selected = Array.isArray(selectedTypes) ? selectedTypes.filter(Boolean) : [];
    const show = (types) => selected.length === 0 || selected.some((type) => types.has(type));

    if (show(DAMAGE_TYPES)) {
      columns.push({ id: 'damage', label: 'dsk.damage', sortable: true, sortType: 'string' });
    }
    if (show(PROTECTION_TYPES)) {
      columns.push({ id: 'protection', label: 'dsk.protection', sortable: true, sortType: 'number' });
    }
    columns.push(
      { id: 'quantity', label: 'dsk.quantity', sortable: true, sortType: 'number' },
      { id: 'price', label: 'dsk.price', sortable: true, sortType: 'number' },
      { id: 'weight', label: 'dsk.weight', sortable: true, sortType: 'number' }
    );
    return columns;
  }

  static readValue(raw) {
    if (raw && typeof raw === 'object' && Object.prototype.hasOwnProperty.call(raw, 'value')) return raw.value;
    return raw;
  }

  static readGlance(item) {
    const type = item?.type;
    const system = item?.system ?? {};
    const glance = {};

    if (GEAR_TYPES.has(type)) {
      for (const key of ['price', 'weight', 'quantity']) {
        if (!Object.prototype.hasOwnProperty.call(system, key)) continue;
        const value = this.readValue(system[key]);
        if (value === undefined || value === null || value === '') continue;
        glance[key] = value;
      }
    }

    if (type === 'meleeweapon' || type === 'rangeweapon') {
      if (system.tp !== undefined && system.tp !== null && system.tp !== '') glance.damage = system.tp;
    } else if (type === 'armor') {
      if (system.rs !== undefined && system.rs !== null && system.rs !== '') glance.protection = system.rs;
    } else if (type === 'ammunition' && system.damageMod) {
      glance.damage = system.damageMod;
    }

    return glance;
  }

  /**
   * @returns {number} Negative when a comes first. Blank numbers stay last in both directions.
   */
  static compare(a, b, column, direction = 'asc') {
    const dir = direction === 'desc' ? -1 : 1;
    const key = column?.id === 'type' ? 'typeLabel' : column?.id;
    const av = a?.[key];
    const bv = b?.[key];

    if (column?.sortType === 'number') {
      const an = av === '' || av == null ? NaN : Number(av);
      const bn = bv === '' || bv == null ? NaN : Number(bv);
      const aOk = Number.isFinite(an);
      const bOk = Number.isFinite(bn);
      if (aOk && bOk && an !== bn) return Math.sign(an - bn) * dir;
      if (aOk !== bOk) return aOk ? -1 : 1;
      return 0;
    }

    return String(av ?? '').localeCompare(String(bv ?? ''), undefined, { numeric: true, sensitivity: 'base' }) * dir;
  }
}
