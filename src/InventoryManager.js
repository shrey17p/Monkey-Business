import { CAR_PARTS, WEAPONS } from './utils/Constants.js';

/**
 * InventoryManager — Backpack storage (12 slots), item inspection,
 * weapon equipping, healing items, and car component tracking.
 */
export class InventoryManager {
    constructor() {
        this.maxSlots = 12;
        this.items = []; // { id, name, type, icon, desc, qty, durability?, maxDurability?, noteText? }
        this.isOpen = false;
        this.selectedIndex = -1;

        this.ui = null;
        this.weaponManager = null;
        this.player = null;
        this.audio = null;

        this._onPartsChanged = null;
    }

    init({ ui, weaponManager, player, audio, onPartsChanged }) {
        this.ui = ui;
        this.weaponManager = weaponManager;
        this.player = player;
        this.audio = audio;
        this._onPartsChanged = onPartsChanged;
    }

    reset() {
        this.items = [];
        this.isOpen = false;
        this.selectedIndex = -1;
        this._render();
    }

    addItem(item) {
        // Prevent duplicate quest/car_part/key/note items
        if (['car_part', 'key', 'note'].includes(item.type)) {
            if (this.hasItem(item.id)) {
                this.ui?.showSubtitle(`I already have the ${item.name}.`, 2500);
                return false;
            }
        }

        // Stackable items: ammo, heal
        if (item.type === 'ammo' || item.type === 'heal') {
            const existing = this.items.find(i => i.id === item.id);
            if (existing) {
                existing.qty += item.qty || 1;
                if (item.type === 'ammo') {
                    this.weaponManager?.addReserveAmmo(item.ammoAmount || 4);
                }
                this.audio?.playSound('pickup', { volume: 0.45 });
                this._render();
                return true;
            }
        }

        // Duplicate weapon check — repair/refill instead of wasting slot
        if (item.type === 'weapon') {
            const existing = this.items.find(i => i.id === item.id);
            if (existing) {
                if (item.id === 'pistol') {
                    this.weaponManager?.addReserveAmmo(4);
                    this.ui?.showSubtitle('Found extra pistol rounds (+4).', 2500);
                } else {
                    existing.durability = existing.maxDurability;
                    this.ui?.showSubtitle(`Replaced ${item.name} with a fresh one.`, 2500);
                }
                this.audio?.playSound('pickup', { volume: 0.45 });
                this._render();
                return true;
            }
        }

        if (this.items.length >= this.maxSlots) {
            this.ui?.showSubtitle('Backpack is full!', 2500);
            return false;
        }

        const entry = {
            id: item.id,
            name: item.name,
            type: item.type,
            icon: item.icon || '📦',
            desc: item.desc || '',
            qty: item.qty || 1,
            durability: item.durability,
            maxDurability: item.maxDurability,
            noteText: item.noteText,
        };
        this.items.push(entry);
        this.audio?.playSound('pickup', { volume: 0.5 });

        if (item.type === 'weapon') {
            this.weaponManager?.unlockWeapon(item.id, entry);
        }
        if (item.type === 'ammo') {
            this.weaponManager?.addReserveAmmo(item.ammoAmount || 4);
        }
        if (item.type === 'car_part' && this._onPartsChanged) {
            this._onPartsChanged(this.getCollectedCarParts());
        }

        this._render();
        return true;
    }

    removeItem(id) {
        const idx = this.items.findIndex(i => i.id === id);
        if (idx >= 0) {
            this.items.splice(idx, 1);
            if (this.selectedIndex === idx) this.selectedIndex = -1;
            this._render();
        }
    }

    hasItem(id) {
        return this.items.some(i => i.id === id);
    }

    getCollectedCarParts() {
        return CAR_PARTS.filter(p => this.hasItem(p.id));
    }

    hasAllCarParts() {
        return CAR_PARTS.every(p => this.hasItem(p.id));
    }

    toggle(inputManager) {
        this.isOpen = !this.isOpen;
        const modal = document.getElementById('inventory-modal');
        if (this.isOpen) {
            inputManager?.exitPointerLock();
            modal.style.display = 'flex';
            this._render();
        } else {
            modal.style.display = 'none';
            inputManager?.requestPointerLock();
        }
    }

    close(inputManager) {
        if (!this.isOpen) return;
        this.isOpen = false;
        document.getElementById('inventory-modal').style.display = 'none';
        inputManager?.requestPointerLock();
    }

    _render() {
        const grid = document.getElementById('inventory-grid');
        const cap = document.getElementById('inventory-capacity');
        const checklist = document.getElementById('parts-checklist-items');
        if (!grid || !cap || !checklist) return;

        cap.textContent = `${this.items.length} / ${this.maxSlots}`;
        grid.innerHTML = '';

        for (let i = 0; i < this.maxSlots; i++) {
            const slot = document.createElement('div');
            slot.className = 'inv-slot';
            const item = this.items[i];

            if (item) {
                if (i === this.selectedIndex) slot.classList.add('selected');
                if (item.type === 'weapon' && this.weaponManager?.currentWeaponId === item.id) {
                    slot.classList.add('equipped');
                }
                const qtyLabel = item.type === 'weapon' && item.durability != null
                    ? `${item.durability}/${item.maxDurability}`
                    : (item.qty > 1 ? `x${item.qty}` : '');

                slot.innerHTML = `
                    ${qtyLabel ? `<span class="slot-qty">${qtyLabel}</span>` : ''}
                    <span class="slot-icon">${item.icon}</span>
                    <span class="slot-name">${item.name}</span>
                `;
                slot.addEventListener('click', () => {
                    this.selectedIndex = i;
                    this._render();
                });
            }
            grid.appendChild(slot);
        }

        // Details pane
        const nameEl = document.getElementById('item-detail-name');
        const typeEl = document.getElementById('item-detail-type');
        const descEl = document.getElementById('item-detail-desc');
        const actEl  = document.getElementById('item-detail-actions');
        actEl.innerHTML = '';

        const sel = this.items[this.selectedIndex];
        if (sel) {
            nameEl.textContent = sel.name;
            typeEl.textContent = sel.type.replace('_', ' ');
            descEl.textContent = sel.desc;

            if (sel.type === 'weapon') {
                const btn = document.createElement('button');
                btn.className = 'inv-action-btn';
                btn.textContent = this.weaponManager?.currentWeaponId === sel.id ? 'Equipped' : 'Equip';
                btn.onclick = () => {
                    this.weaponManager?.equipWeapon(sel.id);
                    this._render();
                };
                actEl.appendChild(btn);
            } else if (sel.type === 'heal') {
                const btn = document.createElement('button');
                btn.className = 'inv-action-btn';
                btn.textContent = 'Use (+35 HP)';
                btn.onclick = () => {
                    if (this.player.health >= this.player.maxHealth) {
                        this.ui?.showSubtitle('Health is already full.', 2000);
                        return;
                    }
                    this.player.heal(35);
                    this.ui?.updateHealth(this.player.health);
                    this.audio?.playSound('pickup', { volume: 0.4 });
                    sel.qty -= 1;
                    if (sel.qty <= 0) this.removeItem(sel.id);
                    else this._render();
                };
                actEl.appendChild(btn);
            } else if (sel.type === 'note' && sel.noteText) {
                const btn = document.createElement('button');
                btn.className = 'inv-action-btn';
                btn.textContent = 'Read Note';
                btn.onclick = () => {
                    this.ui?.showNote(sel.name, sel.noteText);
                };
                actEl.appendChild(btn);
            }
        } else {
            nameEl.textContent = 'Select an item';
            typeEl.textContent = '';
            descEl.textContent = 'Inspect collected engine components, weapons, clues, and supplies.';
        }

        // Car parts checklist
        checklist.innerHTML = '';
        for (const p of CAR_PARTS) {
            const pill = document.createElement('span');
            const got = this.hasItem(p.id);
            pill.className = `part-pill${got ? ' collected' : ''}`;
            pill.textContent = `${got ? '✓ ' : ''}${p.name}`;
            checklist.appendChild(pill);
        }
    }
}
