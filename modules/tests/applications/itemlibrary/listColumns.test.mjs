import assert from 'node:assert/strict';
import test from 'node:test';
import ItemLibraryListColumns from '../../../applications/apps/itemlibrary/listColumns.js';

test('equipment table shows glance columns and drops damage when only armor is selected', () => {
  const all = ItemLibraryListColumns.columnsFor('equipment', []).map((col) => col.id);
  assert.deepEqual(all, ['name', 'type', 'damage', 'protection', 'quantity', 'price', 'weight']);

  const armor = ItemLibraryListColumns.columnsFor('equipment', ['armor']).map((col) => col.id);
  assert.deepEqual(armor, ['name', 'type', 'protection', 'quantity', 'price', 'weight']);
});

test('character, spell, journal, and zoo tables stay name and type', () => {
  for (const tab of ['character', 'spell', 'journal', 'zoo']) {
    assert.deepEqual(
      ItemLibraryListColumns.columnsFor(tab, []).map((col) => col.id),
      ['name', 'type']
    );
  }
});

test('number sort orders values and keeps blanks last in both directions', () => {
  const column = { id: 'weight', sortType: 'number' };
  const light = { weight: 1 };
  const heavy = { weight: 10 };
  const blank = { weight: '' };

  assert.equal(ItemLibraryListColumns.compare(light, heavy, column, 'asc'), -1);
  assert.equal(ItemLibraryListColumns.compare(light, heavy, column, 'desc'), 1);
  assert.equal(ItemLibraryListColumns.compare(blank, heavy, column, 'asc'), 1);
  assert.equal(ItemLibraryListColumns.compare(blank, heavy, column, 'desc'), 1);
});

test('type sort uses the visible label', () => {
  const column = { id: 'type', sortType: 'string' };
  const ordered = [
    { typeLabel: 'Rüstung' },
    { typeLabel: 'Waffe' },
  ].sort((a, b) => ItemLibraryListColumns.compare(a, b, column, 'asc'));
  assert.equal(ordered[0].typeLabel, 'Rüstung');
});

test('glance numbers come from the stored system fields', () => {
  const sword = ItemLibraryListColumns.readGlance({
    type: 'meleeweapon',
    system: { tp: '1d6+2', price: 40, weight: 1.5, quantity: 1 },
  });
  assert.equal(sword.damage, '1d6+2');
  assert.equal(sword.price, 40);
  assert.equal(sword.weight, 1.5);
  assert.equal(sword.quantity, 1);

  const legacy = ItemLibraryListColumns.readGlance({
    type: 'equipment',
    system: { price: { value: 8 }, weight: { value: 2 }, quantity: { value: 3 } },
  });
  assert.equal(legacy.price, 8);
  assert.equal(legacy.weight, 2);
  assert.equal(legacy.quantity, 3);

  const armor = ItemLibraryListColumns.readGlance({
    type: 'armor',
    system: { rs: 3, price: 0, weight: 4, quantity: 1 },
  });
  assert.equal(armor.protection, 3);
  assert.equal(armor.price, 0);

  const gift = ItemLibraryListColumns.readGlance({
    type: 'ahnengabe',
    system: { price: 10 },
  });
  assert.deepEqual(gift, {});
});
