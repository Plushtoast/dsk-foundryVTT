import assert from "node:assert/strict";
import test from "node:test";
import InventorySheet from "../documents/actor/concerns/inventory-sheet.js";

function gear(partial) {
    return {
        name: "Ding",
        _id: partial._id || partial.name,
        type: "equipment",
        system: { category: "misc", quantity: 1, price: 0, preparedWeight: 1 },
        ...partial,
        system: { category: "misc", quantity: 1, price: 0, preparedWeight: 1, ...(partial.system || {}) },
    };
}

function inventoryWith(items, key = "misc") {
    return {
        misc: { items: key === "misc" ? items : [], show: true, dataType: "misc" },
        bags: { items: key === "bags" ? items : [], show: false, dataType: "bags" },
        tools: { items: key === "tools" ? items : [], show: false, dataType: "tools" },
        meleeweapons: { items: key === "meleeweapons" ? items : [], show: false, dataType: "meleeweapon" },
        armor: { items: key === "armor" ? items : [], show: false, dataType: "armor" },
        consumable: { items: key === "consumable" ? items : [], show: false, dataType: "consumable" },
    };
}

test("a registered category icon replaces the shared equipment placeholder", () => {
    const icons = {
        equipment: "systems/dsk/icons/categories/equipment.webp",
        misc: "modules/dsk-core/icons/equipment/Wuerfel.webp",
        meleeweapon: "systems/dsk/icons/categories/meleeweapon.webp",
    };
    const inventory = inventoryWith([gear({ name: "Zelt" })]);
    inventory.meleeweapons.items = [gear({ name: "Axt", _id: "axt", type: "meleeweapon", system: { preparedWeight: 2 } })];
    const result = InventorySheet.prepareInventory(inventory, InventorySheet.defaultState(), { icons });
    assert.equal(result.inventory.misc.img, icons.misc);
    assert.equal(result.ui.tabs.find((tab) => tab.key === "misc").img, icons.misc);
    assert.equal(result.inventory.meleeweapons.img, icons.meleeweapon);
});

test("sort reorders groups when each group has one item", () => {
    const inventory = inventoryWith([gear({ name: "Zelt", system: { preparedWeight: 1 } })]);
    inventory.armor.items = [gear({ name: "Axt", _id: "axt", type: "armor", system: { preparedWeight: 5, rs: 1 } })];
    const shown = (result) => Object.entries(result.inventory).filter(([, section]) => section.show).map(([key]) => key);
    const byName = InventorySheet.prepareInventory(inventory, { ...InventorySheet.defaultState(), sort: "name" });
    const byWeight = InventorySheet.prepareInventory(inventory, { ...InventorySheet.defaultState(), sort: "weight" });
    assert.deepEqual(shown(byName), ["armor", "misc"]);
    assert.deepEqual(shown(byWeight), ["misc", "armor"]);
});

test("sorts by weight and keeps a name tie-break", () => {
    const heavy = gear({ name: "Zelt", system: { preparedWeight: 5 } });
    const light = gear({ name: "Nadel", system: { preparedWeight: 0.1 } });
    const alsoLight = gear({ name: "Aal", system: { preparedWeight: 0.1 } });
    const mid = gear({ name: "Berg", system: { preparedWeight: 3 } });
    const result = InventorySheet.prepareInventory(inventoryWith([heavy, light, alsoLight, mid]), { ...InventorySheet.defaultState(), sort: "weight" });
    assert.deepEqual(result.inventory.misc.items.map((item) => item.name), ["Aal", "Nadel", "Berg", "Zelt"]);
});

test("equipped chip keeps a bag when only the child is worn", () => {
    const bag = gear({
        name: "Sack",
        _id: "bag",
        system: { category: "bags", preparedWeight: 1 },
        children: [gear({ name: "Schwert", _id: "sword", type: "meleeweapon", toggleValue: true, system: { preparedWeight: 1, parent_id: "bag" } })],
    });
    const loose = gear({ name: "Seil", toggleValue: false });
    const result = InventorySheet.prepareInventory(
        inventoryWith([bag, loose], "bags"),
        { ...InventorySheet.defaultState(), equipped: true, hideEmpty: false }
    );
    assert.deepEqual(result.inventory.bags.items.map((item) => item.name), ["Sack"]);
    assert.equal(result.inventory.bags.items[0].children[0].name, "Schwert");
});

test("search finds a name inside a bag and opens that bag in the list", () => {
    const bag = gear({
        name: "Sack",
        _id: "bag",
        system: { category: "bags" },
        children: [
            gear({ name: "Nadel", _id: "needle", system: { category: "tools", parent_id: "bag" } }),
            gear({ name: "Seil", _id: "rope", system: { category: "tools", parent_id: "bag" } }),
        ],
    });
    const originalChildren = bag.children.length;
    const result = InventorySheet.prepareInventory(inventoryWith([bag], "bags"), InventorySheet.defaultState(), { query: "Nadel" });
    assert.equal(bag.children.length, originalChildren);
    const shown = result.inventory.bags.items[0];
    assert.equal(shown.searchOpen, true);
    assert.deepEqual(shown.children.map((item) => item.name), ["Nadel"]);
});

test("opening a container shows its contents and not the rest of the inventory", () => {
    const bag = gear({
        name: "Sack",
        _id: "bag",
        system: { category: "bags" },
        children: [gear({ name: "Nadel", _id: "needle", type: "equipment", system: { category: "tools", parent_id: "bag", preparedWeight: 0.2 } })],
    });
    const other = gear({ name: "Seil", _id: "rope" });
    const inventory = inventoryWith([bag], "bags");
    inventory.misc.items = [other];
    const result = InventorySheet.prepareInventory(inventory, InventorySheet.defaultState(), { containerId: "bag" });
    assert.equal(result.ui.container.name, "Sack");
    assert.equal(result.ui.container.parentId, "");
    assert.deepEqual(result.inventory.tools.items.map((item) => item.name), ["Nadel"]);
    assert.equal(result.inventory.misc.items.length, 0);
    assert.equal(result.inventory.bags.items.length, 0);
});

test("hide empty drops vacant groups and a chosen category stays available", () => {
    const result = InventorySheet.prepareInventory(inventoryWith([gear({ name: "Seil" })]), InventorySheet.defaultState());
    assert.equal(result.inventory.misc.show, true);
    assert.equal(result.inventory.tools.show, false);
    const toolsOnly = inventoryWith([gear({ name: "Hammer", system: { category: "tools" } })], "tools");
    const hidden = InventorySheet.prepareInventory(toolsOnly, InventorySheet.defaultState());
    assert.equal(hidden.inventory.tools.show, true);
    assert.equal(hidden.inventory.misc.show, true);
    assert.equal(hidden.inventory.armor.show, false);
    const armor = InventorySheet.prepareInventory(
        inventoryWith([gear({ name: "Seil" })]),
        { ...InventorySheet.defaultState(), category: "armor", hideEmpty: true }
    );
    assert.equal(armor.inventory.armor.show, true);
    assert.equal(armor.inventory.misc.show, false);
});

test("detail numbers come from fields the item already stores", () => {
    const weapon = InventorySheet.glance({ type: "meleeweapon", system: { tp: "1d6", price: 12, quantity: 1 } });
    assert.deepEqual(weapon.map((badge) => badge.text), ["1d6"]);
    const armor = InventorySheet.glance({ type: "armor", system: { rs: 0, price: 0 } });
    assert.deepEqual(armor.map((badge) => badge.tooltip), ["dsk.protection"]);
    const plain = InventorySheet.glance({ type: "equipment", system: { price: 0, quantity: 1 } });
    assert.equal(plain.length, 0);
});

test("usable chip keeps only items with an on-use effect", () => {
    const usable = gear({ name: "Trank", type: "consumable", OnUseEffect: "macro", system: { quantity: 2, price: 3 } });
    const inert = gear({ name: "Stein" });
    const result = InventorySheet.prepareInventory(
        inventoryWith([usable, inert], "consumable"),
        { ...InventorySheet.defaultState(), useable: true }
    );
    assert.deepEqual(result.inventory.consumable.items.map((item) => item.name), ["Trank"]);
    assert.equal(result.inventory.consumable.items[0].inventoryGlance.some((badge) => badge.tooltip === "dsk.INVENTORY.uses"), true);
});

test("browser state ignores unknown view and sort values", () => {
    const state = InventorySheet.normalizeState({ view: "cards", sort: "price", hideEmpty: false, category: "bags" });
    assert.equal(state.view, "list");
    assert.equal(state.sort, "name");
    assert.equal(state.hideEmpty, false);
    assert.equal(state.category, "bags");
});

test("merchant sheets do not receive the browser", () => {
    const character = { constructor: { PARTS: { inventory: { template: "systems/dsk/templates/actors/actor-equipment.hbs" } } } };
    const merchant = {
        constructor: { PARTS: { inventory: { template: "systems/dsk/templates/actors/merchant/merchant-commerce.hbs" } } },
        merchantSheetActivated() { return true; },
    };
    const shopCharacter = {
        constructor: { PARTS: { inventory: { template: "systems/dsk/templates/actors/actor-equipment.hbs" } } },
        merchantSheetActivated() { return true; },
    };
    assert.equal(InventorySheet.appliesTo(character), true);
    assert.equal(InventorySheet.appliesTo(merchant), false);
    assert.equal(InventorySheet.appliesTo(shopCharacter), false);
});
