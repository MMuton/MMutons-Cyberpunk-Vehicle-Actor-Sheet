import SystemUtils from '/systems/cyberpunk-red-core/modules/utils/cpr-systemUtils.js';
import CPRChat from '/systems/cyberpunk-red-core/modules/chat/cpr-chat.js';

const { ApplicationV2, DialogV2, HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;
const { FormDataExtended } = foundry.applications.ux;

const OWNERSHIP = { NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 };

const DEFAULT_TEMPLATES = [
  { id: 'default-back-seat', name: 'Back Seat', builtIn: false, maxOccupants: 2, canControlWeapons: false, bulletproofGlass: false, glassHpMax: 0, skills: 'Evasion', statMods: '', matchVehicleMove: false, matchOccupantMove: false, grantsTokenControl: false },
  { id: 'default-cockpit', name: 'Cockpit', builtIn: false, maxOccupants: 1, canControlWeapons: true, bulletproofGlass: false, glassHpMax: 0, skills: 'Pilot Air Vehicle, Air Vehicle Tech, Evasion', statMods: '', matchVehicleMove: false, matchOccupantMove: false, grantsTokenControl: true },
  { id: 'default-co-pilot', name: 'Co-Pilot', builtIn: false, maxOccupants: 1, canControlWeapons: true, bulletproofGlass: false, glassHpMax: 0, skills: 'Pilot Air Vehicle, Air Vehicle Tech, Evasion', statMods: '', matchVehicleMove: false, matchOccupantMove: false, grantsTokenControl: false },
  { id: 'default-drivers-seat', name: 'Driver\'s Seat', builtIn: false, maxOccupants: 1, canControlWeapons: true, bulletproofGlass: false, glassHpMax: 0, skills: 'Drive Land Vehicle, Land Vehicle Tech, Evasion', statMods: '', matchVehicleMove: false, matchOccupantMove: false, grantsTokenControl: true },
  { id: 'default-gunner', name: 'Gunner', builtIn: false, maxOccupants: 1, canControlWeapons: true, bulletproofGlass: false, glassHpMax: 0, skills: '', statMods: '', matchVehicleMove: false, matchOccupantMove: false, grantsTokenControl: true },
  { id: 'default-helm', name: 'Helm', builtIn: false, maxOccupants: 1, canControlWeapons: true, bulletproofGlass: false, glassHpMax: 0, skills: 'Pilot Sea Vehicle, Sea Vehicle Tech, Evasion', statMods: '', matchVehicleMove: false, matchOccupantMove: false, grantsTokenControl: true },
  { id: 'default-passenger-seat', name: 'Passenger Seat', builtIn: false, maxOccupants: 1, canControlWeapons: false, bulletproofGlass: false, glassHpMax: 0, skills: 'Evasion', statMods: '', matchVehicleMove: false, matchOccupantMove: false, grantsTokenControl: false },
  { id: 'default-port-side', name: 'Port Side', builtIn: false, maxOccupants: 2, canControlWeapons: true, bulletproofGlass: false, glassHpMax: 0, skills: 'Evasion', statMods: '', matchVehicleMove: false, matchOccupantMove: false, grantsTokenControl: false },
  { id: 'default-starboard-side', name: 'Starboard Side', builtIn: false, maxOccupants: 2, canControlWeapons: true, bulletproofGlass: false, glassHpMax: 0, skills: '', statMods: '', matchVehicleMove: false, matchOccupantMove: false, grantsTokenControl: false },
  { id: 'default-turret', name: 'Turret', builtIn: false, maxOccupants: 1, canControlWeapons: true, bulletproofGlass: false, glassHpMax: 0, skills: 'Evasion', statMods: '', matchVehicleMove: false, matchOccupantMove: false, grantsTokenControl: true }
];

const esc = value => foundry.utils.escapeHTML(String(value ?? ''));

const enrich = value => foundry.applications.ux.TextEditor.implementation.enrichHTML(value || '');

const confirmDelete = (title, content) => DialogV2.confirm({
  window: { title },
  content: `<p>${content}</p>`,
  yes: { default: true },
  no: { default: false }
});

const checkbox = (name, label, checked, cls = '') => `
  <div class="form-group">
    <label>
      <input type="checkbox" name="${name}"${cls ? ` class="${cls}"` : ''}${checked ? ' checked' : ''}/>
      ${label}
    </label>
  </div>`;

const positionFields = (p) => `
  <div class="form-group">
    <label>Max Occupants</label>
    <input type="number" name="maxOccupants" value="${p.maxOccupants || 1}" min="1"/>
  </div>
  ${checkbox('canControlWeapons', 'Can Control Weapons', p.canControlWeapons)}
  ${checkbox('bulletproofGlass', 'Bulletproof Glass', p.bulletproofGlass, 'glass-checkbox')}
  <div class="form-group glass-hp-group"${p.bulletproofGlass ? '' : ' style="display: none;"'}>
    <label>Glass HP Max</label>
    <input type="number" name="glassHpMax" value="${p.glassHpMax || 0}" min="0"/>
  </div>
  <div class="form-group">
    <label>Skills (comma-separated)</label>
    <input type="text" name="skills" value="${esc(p.skills)}" placeholder="Evasion"/>
  </div>
  <div class="form-group">
    <label>Stat Mod (e.g. REF:-2, DEX:+1, REF:=2)</label>
    <input type="text" name="statMods" value="${esc(p.statMods)}" placeholder="REF:-2, DEX:+1"/>
  </div>
  ${checkbox('matchVehicleMove', 'Match Occupant MOVE to Vehicle MOVE', p.matchVehicleMove)}
  ${checkbox('matchOccupantMove', 'Match Vehicle MOVE to Occupant MOVE', p.matchOccupantMove)}
  ${checkbox('matchOccupantRef', 'Set Vehicle REF to Occupant REF (Initiative)', p.matchOccupantRef)}
  ${checkbox('grantsTokenControl', 'Grants Vehicle Token Control', p.grantsTokenControl)}`;

const activatePositionFields = (form) => {
  const { bulletproofGlass, matchVehicleMove, matchOccupantMove } = form.elements;
  bulletproofGlass.addEventListener('change', () => {
    form.querySelector('.glass-hp-group').style.display = bulletproofGlass.checked ? '' : 'none';
  });
  matchVehicleMove.addEventListener('change', () => {
    if (matchVehicleMove.checked) matchOccupantMove.checked = false;
  });
  matchOccupantMove.addEventListener('change', () => {
    if (matchOccupantMove.checked) matchVehicleMove.checked = false;
  });
};

export class PositionTemplateConfig extends ApplicationV2 {
  async render() {
    VehicleSheet.openTemplateManager();
    return this;
  }
}

export class VehicleSheet extends HandlebarsApplicationMixin(ActorSheetV2) {

  static _rideableSyncGuard = new Set();

  static DEFAULT_OPTIONS = {
    classes: ['cyberpunk-red', 'actor', 'vas-vehicle'],
    position: { width: 820, height: 750 },
    window: { resizable: true },
    form: { submitOnChange: true, closeOnSubmit: false }
  };

  static PARTS = {
    sheet: {
      template: 'modules/mmutons-cyberpunk-red-vas/templates/vehicle-sheet.hbs',
      scrollable: ['.sheet-body']
    }
  };

  tabGroups = { primary: 'main' };

  get title() {
    return this.actor.isToken ? `[Token] ${this.actor.name}` : this.actor.name;
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    if (this.actor.isOwner && !this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions')) {
      this.actor.setFlag('mmutons-cyberpunk-red-vas', 'positions', []);
    }
  }

  async _syncPermissionsDaily() {
    if (!game.user.isGM) return;
    const syncedAt = this.actor.getFlag('mmutons-cyberpunk-red-vas', 'permissionsSynced');
    const oneDayMs = 24 * 60 * 60 * 1000;
    if (syncedAt && (Date.now() - syncedAt) <= oneDayMs) return;
    const positions = this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || [];
    if (positions.length === 0) return;
    await this.actor.setFlag('mmutons-cyberpunk-red-vas', 'permissionsSynced', Date.now());
    await this._syncOccupantAccess(positions);
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);

    context.actor = this.actor;
    context.cssClass = this.isEditable ? 'editable' : 'locked';
    context.activeTab = this.tabGroups.primary;
    context.positions = await this._preparePositions();
    context.weapons = this.actor.items.filter(i => i.type === 'weapon');
    context.armor = this.actor.items.filter(i => i.type === 'armor');

    const excludedTypes = ['weapon', 'armor', 'skill', 'role', 'criticalInjury'];
    const cargoItems = this.actor.items.filter(i => {
      if (excludedTypes.includes(i.type)) return false;
      if (i.type === 'itemUpgrade' && i.getFlag('mmutons-cyberpunk-red-vas', 'mounted')) return false;
      if (i.type === 'cyberware' && i.getFlag('mmutons-cyberpunk-red-vas', 'installed')) return false;
      if (i.name && i.name.includes('Option Slots')) return false;
      return true;
    });

    context.cargoByCategory = this._sortCargoByCategory(cargoItems);
    context.mountedUpgrades = this._prepareMountedUpgrades();
    context.criticalInjuries = this.actor.items.filter(i => i.type === 'criticalInjury');

    const information = this.actor.system.information || {};
    context.information = information;
    context.enrichedDescription = await enrich(information.description);
    context.enrichedNotes = await enrich(information.notes);
    context.isOwner = this.actor.isOwner;

    return context;
  }

  _prepareSubmitData(event, form, formData, updateData) {
    const submitData = super._prepareSubmitData(event, form, formData, updateData);
    for (const key of Object.keys(foundry.utils.flattenObject(this.actor.overrides))) {
      foundry.utils.deleteProperty(submitData, key);
    }
    return submitData;
  }

  _sortCargoByCategory(cargoItems) {
    if (!cargoItems || cargoItems.length === 0) return null;

    const grouped = {};
    cargoItems.forEach(item => {
      const type = item.type;
      if (!grouped[type]) grouped[type] = [];
      grouped[type].push(item);
    });

    return Object.keys(grouped).sort().map(category => ({
      categoryName: category.charAt(0).toUpperCase() + category.slice(1),
      items: grouped[category].sort((a, b) => a.name.localeCompare(b.name))
    }));
  }

  _prepareMountedUpgrades() {
    const upgrades = this.actor.items.filter(i =>
      i.type === 'itemUpgrade' && i.getFlag('mmutons-cyberpunk-red-vas', 'mounted')
    );
    const cyberware = this.actor.items.filter(i =>
      i.type === 'cyberware' && i.getFlag('mmutons-cyberpunk-red-vas', 'installed')
    );

    return [...upgrades, ...cyberware].map(item => ({
      id: item.id,
      name: item.name,
      img: item.img,
      type: item.type,
      description: item.system.description?.value || ''
    }));
  }

  async _preparePositions() {
    const positions = this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || [];
    const prepared = [];

    for (const pos of positions) {
      const occupantPromises = (pos.occupants || []).map(async (uuid) => {
        try {
          const actor = await fromUuid(uuid);
          if (actor && actor.testUserPermission(game.user, "OBSERVER")) {
            if (VehicleSheet._isDemon(actor)) {
              return {
                uuid: uuid,
                id: actor.id,
                name: actor.name,
                img: actor.img,
                type: actor.type,
                isDemon: true,
                combatNumber: VehicleSheet._demonCombatNumber(actor),
                hp: actor.system.stats?.rez?.value || 0,
                hpMax: actor.system.stats?.rez?.max || 0
              };
            }
            return {
              uuid: uuid,
              id: actor.id,
              name: actor.name,
              img: actor.img,
              type: actor.type,
              hp: actor.system.derivedStats?.hp?.value || 0,
              hpMax: actor.system.derivedStats?.hp?.max || 0
            };
          }
        } catch (error) {
          console.warn(`VAS | Could not load occupant ${uuid}:`, error);
        }
        return null;
      });

      const occupants = (await Promise.all(occupantPromises)).filter(o => o !== null);
      const assignedWeapons = this.actor.items.filter(item =>
        item.type === 'weapon' && item.getFlag('mmutons-cyberpunk-red-vas', 'mountedPosition') === pos.id
      );
      const maxOccupants = pos.maxOccupants || 1;

      prepared.push({
        ...pos,
        occupants: occupants,
        hasOccupants: occupants.length > 0,
        isFull: occupants.length >= maxOccupants,
        isCrammed: occupants.length > maxOccupants,
        weapons: assignedWeapons,
        hasWeapons: assignedWeapons.length > 0,
        skillsList: (pos.skills || '').split(',').map(s => s.trim()).filter(s => s),
        bulletproofGlass: pos.bulletproofGlass || false,
        glassHp: pos.glassHp || 0,
        glassHpMax: pos.glassHpMax || 0
      });
    }

    return prepared.sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  _on(selector, type, handler) {
    this.element.querySelectorAll(selector).forEach(el => el.addEventListener(type, handler.bind(this)));
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    this.changeTab(this.tabGroups.primary, 'primary', { force: true, updatePosition: false });

    this._syncPermissionsDaily().catch(error => console.error('VAS | permission sync error:', error));

    this._on('.item-edit', 'click', this._onItemEdit);
    this._on('.occupant-view', 'click', this._onOccupantView);
    this._on('.select-token', 'click', this._onSelectToken);
    this._on('.weapon-sheet-btn', 'click', this._onWeaponSheet);
    this._on('.weapon-action-icon[data-action-type="changeAmmo"]', 'click', this._onChangeAmmo);
    this._on('.weapon-action-icon[data-action-type="reload"]', 'click', this._onReload);
    this._on('.position-weapons-compact .rollable', 'click', this._onWeaponRoll);
    this._on('.position-skills .skill-tag.rollable', 'click', this._onSkillRoll);
    this._on('.glass-hp', 'click', this._onGlassHpClick);
    this._on('.upgrade-mount', 'click', this._onUpgradeMount);
    this._on('.upgrade-unmount', 'click', this._onUpgradeUnmount);
    this._on('.upgrade-view', 'click', this._onItemEdit);
    this._on('.cyberware-install', 'click', this._onCyberwareInstall);
    this._on('.cyberware-uninstall', 'click', this._onCyberwareUninstall);
    this._on('.drop-zone', 'dragover', this._onOccupantDragOver);
    this._on('.drop-zone', 'dragleave', this._onOccupantDragLeave);
    this._on('.drop-zone', 'drop', this._onOccupantDrop);

    const nameInput = this.element.querySelector('.charname input');
    if (nameInput) {
      const resizeName = () => nameInput.setAttribute('size', Math.max(6, (nameInput.value || nameInput.placeholder || '').length));
      resizeName();
      nameInput.addEventListener('input', resizeName);
    }

    if (!this.isEditable) return;

    this._on('button.item-create', 'click', this._onItemCreate);
    this._on('.item-delete', 'click', this._onItemDelete);
    this._on('button.position-add', 'click', this._onPositionAdd);
    this._on('.position-edit', 'click', this._onPositionEdit);
    this._on('.position-delete', 'click', this._onPositionDelete);
    this._on('.occupant-remove', 'click', this._onOccupantRemove);
    this._on('.weapon-mount', 'click', this._onWeaponMount);
    this._on('.weapon-unmount', 'click', this._onWeaponUnmount);
    this._on('.armor-equip', 'click', this._onArmorEquip);
    this._on('.fire-checkbox', 'click', this._onFireCheckboxToggle);
    this._on('.item-split', 'click', this._onItemSplit);
  }

  _onItemEdit(event) {
    event.preventDefault();
    const itemId = event.currentTarget.closest('[data-item-id]')?.dataset.itemId;
    this.actor.items.get(itemId)?.sheet.render({ force: true });
  }

  _onWeaponSheet(event) {
    event.preventDefault();
    this.actor.items.get(event.currentTarget.dataset.itemId)?.sheet.render({ force: true });
  }

  _onOccupantView(event) {
    event.preventDefault();
    fromUuid(event.currentTarget.dataset.occupantUuid).then(actor => actor?.sheet.render({ force: true }));
  }

  async _onSelectToken(event) {
    event.preventDefault();
    const posId = event.currentTarget.dataset.positionId;
    const controlled = canvas.tokens.controlled;

    if (controlled.length === 0) {
      ui.notifications.warn('Please select a token first');
      return;
    }
    if (controlled.length > 1) {
      ui.notifications.warn('Please select only one token');
      return;
    }

    const actor = controlled[0].actor;
    if (!actor) return;

    const positions = foundry.utils.deepClone(
      this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || []
    );

    positions.forEach(p => {
      if (!p.occupants) p.occupants = [];
      p.occupants = p.occupants.filter(u => u !== actor.uuid);
    });

    const targetPos = positions.find(p => p.id === posId);
    if (targetPos) {
      if (!targetPos.occupants) targetPos.occupants = [];

      const maxOccupants = targetPos.maxOccupants || 1;
      if (targetPos.occupants.length > maxOccupants) return;

      targetPos.occupants.push(actor.uuid);
      await this.actor.setFlag('mmutons-cyberpunk-red-vas', 'positions', positions);
      await this._grantVehicleAccess(actor.uuid, posId);
    }
  }

  async _onItemCreate(event) {
    event.preventDefault();
    const type = event.currentTarget.dataset.type;
    return Item.create({ name: `New ${type.capitalize()}`, type: type, system: {} }, { parent: this.actor });
  }

  async _onItemDelete(event) {
    event.preventDefault();
    event.stopPropagation();

    const itemId = event.currentTarget.closest('[data-item-id]')?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (!item) return;

    if (await confirmDelete('Delete Item', `Delete ${esc(item.name)}?`)) await item.delete();
  }

  async _onPositionAdd(event) {
    event.preventDefault();
    event.stopPropagation();

    const positions = foundry.utils.deepClone(
      this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || []
    );

    positions.push({
      id: foundry.utils.randomID(),
      name: 'New Position',
      order: positions.length + 1,
      occupants: [],
      skills: '',
      statMods: '',
      maxOccupants: 1,
      canControlWeapons: false,
      grantsTokenControl: false,
      matchVehicleMove: false,
      matchOccupantMove: false,
      matchOccupantRef: false
    });

    await this.actor.setFlag('mmutons-cyberpunk-red-vas', 'positions', positions);
  }

  async _onPositionEdit(event) {
    event.preventDefault();
    const posId = event.currentTarget.dataset.positionId;
    const pos = this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions')?.find(p => p.id === posId);
    if (!pos) return;

    DialogV2.wait({
      classes: ['vas-dialog'],
      position: { width: 400 },
      window: { title: `Edit Position: ${pos.name}` },
      content: `
        <button type="button" class="vas-template-btn">
          <i class="fas fa-clipboard-list"></i> Templates
        </button>
        <div class="form-group">
          <label>Position Name</label>
          <input type="text" name="name" value="${esc(pos.name)}"/>
        </div>
        <div class="form-group">
          <label>Display Order</label>
          <input type="number" name="order" value="${pos.order || 1}" min="1"/>
        </div>
        ${positionFields(pos)}`,
      buttons: [
        {
          action: 'save',
          icon: 'fas fa-save',
          label: 'Save',
          default: true,
          callback: (_event, button) => this._savePosition(posId, new FormDataExtended(button.form).object)
        },
        { action: 'cancel', label: 'Cancel' }
      ],
      render: (_event, dialog) => {
        const form = dialog.element.querySelector('form');
        activatePositionFields(form);
        form.querySelector('.vas-template-btn').addEventListener('click', () => VehicleSheet._showTemplatePicker(form));
      }
    });
  }

  async _savePosition(posId, fd) {
    const positions = foundry.utils.deepClone(
      this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || []
    );
    const position = positions.find(p => p.id === posId);
    if (!position) return;

    position.name = fd.name;
    position.order = Number(fd.order);
    position.maxOccupants = Number(fd.maxOccupants);
    position.canControlWeapons = fd.canControlWeapons;
    position.skills = fd.skills;
    position.statMods = fd.statMods || '';
    position.bulletproofGlass = fd.bulletproofGlass;
    position.grantsTokenControl = fd.grantsTokenControl;
    position.matchVehicleMove = fd.matchVehicleMove || false;
    position.matchOccupantMove = fd.matchOccupantMove || false;
    position.matchOccupantRef = fd.matchOccupantRef || false;

    if (fd.bulletproofGlass) {
      const newMax = Number(fd.glassHpMax);
      position.glassHpMax = newMax;
      position.glassHp = position.glassHp ? Math.min(position.glassHp, newMax) : newMax;
    } else {
      position.glassHp = 0;
      position.glassHpMax = 0;
    }

    await this.actor.setFlag('mmutons-cyberpunk-red-vas', 'positions', positions);
  }

  async _onPositionDelete(event) {
    event.preventDefault();
    const posId = event.currentTarget.dataset.positionId;

    if (!await confirmDelete('Delete Position', 'Delete this position?')) return;

    const positions = (
      this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || []
    ).filter(p => p.id !== posId);

    await this.actor.setFlag('mmutons-cyberpunk-red-vas', 'positions', positions);
  }

  async _onOccupantRemove(event) {
    event.preventDefault();
    const posId = event.currentTarget.dataset.positionId;
    const occUuid = event.currentTarget.dataset.occupantUuid;

    const positions = foundry.utils.deepClone(
      this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || []
    );
    const pos = positions.find(p => p.id === posId);

    if (pos) {
      pos.occupants = (pos.occupants || []).filter(u => u !== occUuid);
      await this.actor.setFlag('mmutons-cyberpunk-red-vas', 'positions', positions);
      await this._revokeVehicleAccess(occUuid);
      await this._rideableDismount(occUuid);
    }
  }

  async _rideableDismount(occUuid) {
    try {
      if (!game.settings.get('mmutons-cyberpunk-red-vas', 'rideableIntegration')) return;
      const rideable = game.modules.get('Rideable');
      if (!rideable?.active || !game.Rideable?.UnMount) return;

      const vehToken = this.token
        ?? canvas?.scene?.tokens?.find(t => t.actorId === this.actor.id);
      if (!vehToken) return;

      const riders = rideable.api?.RideableFlags?.RiderTokens?.(vehToken) || [];
      const toDismount = riders.filter(rt => (rt?.actor?.uuid) === occUuid);
      if (toDismount.length === 0) return;

      const key = `${this.actor.id}:${occUuid}`;
      VehicleSheet._rideableSyncGuard.add(key);
      try {
        await game.Rideable.UnMount(toDismount);
      } finally {
        setTimeout(() => VehicleSheet._rideableSyncGuard.delete(key), 2000);
      }
    } catch (error) {
      console.error('VAS | _rideableDismount error:', error);
    }
  }

  async _onWeaponMount(event) {
    event.preventDefault();
    const item = this.actor.items.get(event.currentTarget.dataset.itemId);
    if (!item) return;

    const positions = (this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || []).filter(p => p.canControlWeapons);
    if (positions.length === 0) {
      ui.notifications.warn('No weapon-capable positions found');
      return;
    }

    DialogV2.wait({
      classes: ['vas-dialog'],
      position: { width: 400 },
      window: { title: `Mount ${item.name}` },
      content: '<p>Select position:</p>',
      buttons: [
        ...positions.map(pos => ({
          action: pos.id,
          label: pos.name,
          callback: () => item.setFlag('mmutons-cyberpunk-red-vas', 'mountedPosition', pos.id)
        })),
        { action: 'cancel', label: 'Cancel' }
      ]
    });
  }

  async _onWeaponUnmount(event) {
    event.preventDefault();
    const item = this.actor.items.get(event.currentTarget.dataset.itemId);
    if (item) await item.unsetFlag('mmutons-cyberpunk-red-vas', 'mountedPosition');
  }

  _getVehicleToken() {
    return this.token ?? canvas.scene?.tokens?.find(t => t.actorId === this.actor.id) ?? null;
  }

  async _onFireCheckboxToggle(event) {
    event.preventDefault();
    const { itemId, fireMode } = event.currentTarget.dataset;
    const isActive = this.actor.getFlag('cyberpunk-red-core', `firetype-${itemId}`) === fireMode;

    if (fireMode === 'autofire') await this._switchDvTable(!isActive);

    if (isActive) {
      await this.actor.unsetFlag('cyberpunk-red-core', `firetype-${itemId}`);
    } else {
      await this.actor.setFlag('cyberpunk-red-core', `firetype-${itemId}`, fireMode);
    }
  }

  async _switchDvTable(autofire) {
    const token = this._getVehicleToken();
    const current = token?.getFlag('cyberpunk-red-core', 'cprDvTable')?.name;
    if (!current) return;

    const base = current.replace(' (Autofire)', '');
    const wanted = autofire ? `${base} (Autofire)` : base;
    if (wanted === current) return;

    const dvTables = await SystemUtils.GetDvTables();
    if (dvTables.some(table => table.name === wanted)) {
      await SystemUtils.SetDvTable({ document: token }, wanted);
    }
  }

  _getFireCheckbox(weaponID) {
    return this.actor.getFlag('cyberpunk-red-core', `firetype-${weaponID}`) || 'attack';
  }

  async _onChangeAmmo(event) {
    event.preventDefault();
    const item = this.actor.items.get(event.currentTarget.dataset.itemId);
    if (item?.load) await item.load();
  }

  async _onReload(event) {
    event.preventDefault();
    const item = this.actor.items.get(event.currentTarget.dataset.itemId);
    if (item?.reload) await item.reload();
  }

  async _rollFor(event, occupant, item, cprRoll, entityData) {
    if (!await cprRoll.handleRollDialog(event, occupant, item)) return null;

    const confirmed = await item.confirmRoll(cprRoll);
    if (!confirmed) return null;

    const isDemon = VehicleSheet._isDemon(occupant);
    if (isDemon) confirmed.luck = 0;

    await confirmed.roll();

    if (!isDemon && Number.isInteger(confirmed.luck) && confirmed.luck > 0) {
      const luckStat = occupant.system.stats.luck.value;
      await occupant.update({
        'system.stats.luck.value': luckStat - Math.min(confirmed.luck, luckStat)
      });
    }

    confirmed.entityData = {
      ...entityData,
      tokens: Array.from(game.user.targets).map(t => t.id),
      item: item.id
    };

    await CPRChat.RenderRollCard(confirmed);
    return confirmed;
  }

  _reportRollError(error) {
    console.error('VAS | roll error:', error);
    ui.notifications.error('The roll failed. Press F12 and check the console for details.');
  }

  async _onWeaponRoll(event) {
    event.preventDefault();
    event.stopPropagation();

    try {
      const { itemId, rollType: button } = event.currentTarget.dataset;
      const item = this.actor.items.get(itemId);
      if (!item) return;

      const mountedPos = item.getFlag('mmutons-cyberpunk-red-vas', 'mountedPosition');
      if (!mountedPos) return;

      const positions = this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || [];
      const position = positions.find(p => p.id === mountedPos);
      if (!position?.occupants?.length) return;

      const occupant = await fromUuid(position.occupants[0]);
      if (!occupant) return;

      const fireMode = this._getFireCheckbox(itemId);
      const isAttack = button === 'attack';
      const skillName = ['autofire', 'suppressive'].includes(fireMode) ? 'Autofire' : item.system.weaponSkill;
      const isDemon = VehicleSheet._isDemon(occupant);
      if (isAttack && !isDemon && !occupant.items.some(i => i.type === 'skill' && i.name === skillName)) {
        ui.notifications.warn(`VAS | ${occupant.name} does not have the "${skillName}" skill needed for ${item.name}.`);
        return;
      }

      const roller = isDemon
        ? VehicleSheet._demonRoller(occupant, [item.system.weaponSkill, 'Autofire'])
        : occupant;
      const cprRoll = isAttack
        ? item.createRoll(fireMode, roller)
        : item.createRoll('damage', roller, { damageType: fireMode });
      if (isDemon && isAttack) {
        const statName = item.system.isRanged && item.system.weaponType !== 'thrownWeapon' ? 'ref' : 'dex';
        VehicleSheet._applyCombatNumber(cprRoll, occupant);
        cprRoll.addMod(VehicleSheet._demonSeatMods(position, statName));
      }
      if (!isAttack && fireMode === 'aimed') {
        cprRoll.location = this.actor.getFlag('cyberpunk-red-core', 'aimedLocation') || cprRoll.location;
      }

      const vehicleToken = this._getVehicleToken();
      const rolled = await this._rollFor(event, roller, item, cprRoll, {
        actor: this.actor.id,
        token: vehicleToken?.id ?? null
      });
      if (!rolled) return;

      if (isAttack && fireMode === 'aimed' && rolled.location && this.actor.isOwner) {
        await this.actor.setFlag('cyberpunk-red-core', 'aimedLocation', rolled.location);
      }

      if (!game.user.isGM && vehicleToken && game.modules.get('autoanimations')?.active) {
        const tokenObject = vehicleToken.object ?? canvas.tokens.get(vehicleToken.id);
        if (tokenObject) {
          window.AutomatedAnimations?.playAnimation?.(tokenObject, item, { targets: Array.from(game.user.targets) });
        }
      }
    } catch (error) {
      this._reportRollError(error);
    }
  }

  async _onSkillRoll(event) {
    event.preventDefault();

    try {
      const { positionId, rollTitle: skillTitle } = event.currentTarget.dataset;

      const pos = this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions')?.find(p => p.id === positionId);
      if (!pos?.occupants?.length) return;

      const occupant = await fromUuid(pos.occupants[0]);
      if (!occupant) return;

      if (VehicleSheet._isDemon(occupant)) {
        await this._rollDemonSkill(event, pos, occupant, skillTitle);
        return;
      }

      const skill = occupant.items.find(i => i.type === 'skill' && VehicleSheet._skillNameMatches(i.name, skillTitle));
      if (!skill) {
        ui.notifications.warn(`VAS | Skill "${skillTitle}" not found.`);
        return;
      }

      await this._rollFor(event, occupant, skill, skill.createRoll('skill', occupant), {
        actor: occupant.id,
        token: occupant.token?.id ?? null
      });
    } catch (error) {
      this._reportRollError(error);
    }
  }

  async _rollDemonSkill(event, pos, demon, skillTitle) {
    const statName = await VehicleSheet._lookupSkillStat(skillTitle);
    const roller = VehicleSheet._demonRoller(demon, [skillTitle]);
    const skill = new CONFIG.Item.documentClass({
      name: skillTitle,
      type: 'skill',
      system: { level: 0, stat: statName ?? 'ref' }
    });

    const cprRoll = skill.createRoll('skill', roller);
    VehicleSheet._applyCombatNumber(cprRoll, demon);
    cprRoll.addMod(VehicleSheet._demonSeatMods(pos, statName));

    await this._rollFor(event, roller, skill, cprRoll, {
      actor: demon.id,
      token: demon.token?.id ?? null
    });
  }

  static _isDemon(actor) {
    return actor?.type === 'demon';
  }

  static _isDemonUuid(uuid) {
    try {
      return VehicleSheet._isDemon(fromUuidSync(uuid));
    } catch (e) {
      return false;
    }
  }

  static _demonCombatNumber(demon) {
    return Number.parseInt(demon?.system?.stats?.combatNumber, 10) || 0;
  }

  static _combatNumberLabel() {
    const key = 'CPR.global.demon.combatNumber';
    const label = game.i18n.localize(key);
    return label && label !== key ? label : 'Combat Number';
  }

  static _demonRoller(demon, skillNames = []) {
    const cn = VehicleSheet._demonCombatNumber(demon);
    const skills = [...skillNames.filter(Boolean), VehicleSheet._combatNumberLabel()]
      .map(name => ({ name, type: 'skill', system: { level: 0, stat: 'ref' } }));
    const fallback = skills[skills.length - 1];
    return {
      id: demon.id,
      uuid: demon.uuid,
      name: demon.name,
      img: demon.img,
      type: demon.type,
      system: demon.system,
      effects: demon.effects,
      items: { find: (fn) => skills.find(fn) ?? fallback },
      itemTypes: { role: [], skill: skills, cyberware: [] },
      allApplicableEffects: () => demon.allApplicableEffects(),
      getStat: () => cn,
      getSkillLevel: () => 0,
      getArmorPenaltyMods: () => 0,
      getWoundStateMods: () => 0,
      testUserPermission: (...args) => demon.testUserPermission(...args)
    };
  }

  static _applyCombatNumber(cprRoll, demon) {
    cprRoll.statName = VehicleSheet._combatNumberLabel();
    cprRoll.statValue = VehicleSheet._demonCombatNumber(demon);
    cprRoll.skillValue = 0;
  }

  static _demonSeatMods(position, statName) {
    if (!position?.statMods || !statName) return [];
    const key = `system.stats.${statName}.value`;
    return VehicleSheet._parseStatMods(position.statMods)
      .filter(c => c.key === key && c.mode === 2)
      .map(c => ({ value: Number(c.value), source: `VAS: ${position.name}` }));
  }

  static _skillNameMatches(name, title) {
    const normalize = s => String(s ?? '').normalize('NFC').trim().toLowerCase();
    const toCamel = n => n.split(' ').map((w, i) => i === 0 ? w.charAt(0).toLowerCase() + w.slice(1) : w.charAt(0).toUpperCase() + w.slice(1)).join('');
    if (normalize(name) === normalize(title)) return true;
    const label = game.i18n.localize(`CPR.global.itemType.skill.${toCamel(String(name ?? ''))}`);
    return !!label && normalize(label) === normalize(title);
  }

  static async _lookupSkillStat(skillTitle) {
    VehicleSheet._skillStatCache ??= new Map();
    const cacheKey = String(skillTitle).trim().toLowerCase();
    if (VehicleSheet._skillStatCache.has(cacheKey)) return VehicleSheet._skillStatCache.get(cacheKey);

    let stat = game.items.find(i => i.type === 'skill' && VehicleSheet._skillNameMatches(i.name, skillTitle))?.system?.stat ?? null;
    if (!stat) {
      const packs = game.packs
        .filter(p => p.documentName === 'Item')
        .sort((a, b) => (b.metadata.packageName === 'cyberpunk-red-core') - (a.metadata.packageName === 'cyberpunk-red-core'));
      for (const pack of packs) {
        try {
          const index = await pack.getIndex({ fields: ['system.stat'] });
          const entry = index.find(e => e.type === 'skill' && VehicleSheet._skillNameMatches(e.name, skillTitle));
          if (entry?.system?.stat) { stat = entry.system.stat; break; }
        } catch (e) {
          console.warn(`VAS | Could not read ${pack.collection}:`, e);
        }
      }
    }
    VehicleSheet._skillStatCache.set(cacheKey, stat);
    return stat;
  }

  async _onArmorEquip(event) {
    event.preventDefault();
    const itemId = event.currentTarget.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (!item) return;

    const currentState = item.system.equipped || 'owned';
    const states = ['equipped', 'owned', 'carried'];
    const currentIndex = states.indexOf(currentState);
    const newState = states[(currentIndex + 1) % states.length];

    await item.update({'system.equipped': newState});

    if (newState === 'equipped') {
      if (item.system.isBodyLocation) {
        const bodySP = item.system.bodyLocation?.sp || 0;
        const bodyAblation = item.system.bodyLocation?.ablation || 0;
        await this.actor.update({
          'system.externalData.currentArmorBody.value': bodySP - bodyAblation,
          'system.externalData.currentArmorBody.max': bodySP,
          'system.externalData.currentArmorBody.id': itemId
        });
      }
      if (item.system.isHeadLocation) {
        const headSP = item.system.headLocation?.sp || 0;
        const headAblation = item.system.headLocation?.ablation || 0;
        await this.actor.update({
          'system.externalData.currentArmorHead.value': headSP - headAblation,
          'system.externalData.currentArmorHead.max': headSP,
          'system.externalData.currentArmorHead.id': itemId
        });
      }
    } else {
      if (item.system.isBodyLocation) {
        await this.actor.update({
          'system.externalData.currentArmorBody.value': 0,
          'system.externalData.currentArmorBody.max': 0,
          'system.externalData.currentArmorBody.id': null
        });
      }
      if (item.system.isHeadLocation) {
        await this.actor.update({
          'system.externalData.currentArmorHead.value': 0,
          'system.externalData.currentArmorHead.max': 0,
          'system.externalData.currentArmorHead.id': null
        });
      }
    }
  }

  _onOccupantDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add('dragover');
  }

  _onOccupantDragLeave(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.classList.remove('dragover');
  }

  async _onOccupantDrop(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('dragover');

    let data;
    try {
      data = JSON.parse(event.dataTransfer.getData('text/plain'));
    } catch (e) {
      return;
    }
    if (!data || data.type !== 'occupant') return;

    const toPositionId = event.currentTarget.dataset.positionId;
    if (toPositionId === data.fromPosition) return;

    const positions = foundry.utils.deepClone(
      this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || []
    );

    const fromPos = positions.find(p => p.id === data.fromPosition);
    if (fromPos) fromPos.occupants = (fromPos.occupants || []).filter(u => u !== data.uuid);

    const toPos = positions.find(p => p.id === toPositionId);
    if (toPos) {
      if (!toPos.occupants) toPos.occupants = [];
      const maxOccupants = toPos.maxOccupants || 1;
      if (toPos.occupants.length > maxOccupants) return;
      toPos.occupants.push(data.uuid);
    }

    await this.actor.setFlag('mmutons-cyberpunk-red-vas', 'positions', positions);
    if (toPos) await this._grantVehicleAccess(data.uuid, toPositionId);
  }

  async _onGlassHpClick(event) {
    event.preventDefault();
    const posId = event.currentTarget.dataset.positionId;
    const pos = this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions')?.find(p => p.id === posId);
    if (!pos) return;

    const apply = sign => (_event, button) =>
      this._updateGlassHp(posId, sign * (Number(button.form.elements.amount.value) || 0));

    DialogV2.wait({
      position: { width: 400 },
      window: { title: `${pos.name} - Bulletproof Glass` },
      content: `
        <div class="form-group">
          <label>Current HP: ${pos.glassHp}/${pos.glassHpMax}</label>
        </div>
        <div class="form-group">
          <label>Amount</label>
          <input type="number" name="amount" value="" autofocus/>
        </div>`,
      buttons: [
        { action: 'damage', icon: 'fas fa-heart-broken', label: 'Damage', default: true, callback: apply(-1) },
        { action: 'repair', icon: 'fas fa-wrench', label: 'Repair', callback: apply(1) }
      ]
    });
  }

  async _updateGlassHp(positionId, change) {
    const positions = foundry.utils.deepClone(
      this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || []
    );

    const position = positions.find(p => p.id === positionId);
    if (!position) return;

    position.glassHp = Math.max(0, Math.min(position.glassHpMax, position.glassHp + change));
    await this.actor.setFlag('mmutons-cyberpunk-red-vas', 'positions', positions);
  }

  async _onUpgradeMount(event) {
    event.preventDefault();
    const item = this.actor.items.get(event.currentTarget.dataset.itemId);
    if (!item) return;
    await item.setFlag('mmutons-cyberpunk-red-vas', 'mounted', true);
  }

  async _onUpgradeUnmount(event) {
    event.preventDefault();
    const item = this.actor.items.get(event.currentTarget.dataset.itemId);
    if (item) await item.unsetFlag('mmutons-cyberpunk-red-vas', 'mounted');
  }

  async _onCyberwareInstall(event) {
    event.preventDefault();
    const item = this.actor.items.get(event.currentTarget.dataset.itemId);
    if (item) await item.setFlag('mmutons-cyberpunk-red-vas', 'installed', true);
  }

  async _onCyberwareUninstall(event) {
    event.preventDefault();
    const item = this.actor.items.get(event.currentTarget.dataset.itemId);
    if (item) await item.unsetFlag('mmutons-cyberpunk-red-vas', 'installed');
  }

  static async reconcilePermissions(actor) {
    if (!game.user.isGM) return;
    try {
      const positions = actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || [];
      const players = game.users.filter(u => !u.isGM);

      for (const user of players) {
        let highestLevel = OWNERSHIP.NONE;

        for (const pos of positions) {
          let userInPos = false;
          for (const uuid of (pos.occupants || [])) {
            if (!uuid.startsWith('Actor.')) continue;
            const occupantActor = game.actors.get(uuid.split('.')[1]);
            if (occupantActor && occupantActor.testUserPermission(user, 'OWNER')) {
              userInPos = true;
              break;
            }
          }
          if (!userInPos) continue;
          const level = (pos.grantsTokenControl || pos.canControlWeapons) ? OWNERSHIP.OWNER : OWNERSHIP.OBSERVER;
          if (level > highestLevel) highestLevel = level;
        }

        const preserveGMPermissions = game.settings.get('mmutons-cyberpunk-red-vas', 'preserveGMPermissions');

        const currentLevel = actor.ownership?.[user.id] ?? OWNERSHIP.NONE;
        const targetActorLevel = preserveGMPermissions ? Math.max(highestLevel, currentLevel) : highestLevel;
        if (targetActorLevel !== currentLevel) {
          await actor.update({ [`ownership.${user.id}`]: targetActorLevel });
        }
      }
    } catch (error) {
      console.error('VAS | reconcilePermissions error:', error);
    }
  }

  static _parseStatMods(statMods) {
    const statKeyMap = {
      'REF':  'system.stats.ref.value',
      'DEX':  'system.stats.dex.value',
      'BODY': 'system.stats.body.value',
      'COOL': 'system.stats.cool.value',
      'WILL': 'system.stats.will.value',
      'LUCK': 'system.stats.luck.value',
      'TECH': 'system.stats.tech.value',
      'INT':  'system.stats.int.value',
      'MOVE': 'system.stats.move.value',
      'EMP':  'system.stats.emp.value'
    };
    const changes = [];
    if (!statMods) return changes;
    for (const entry of statMods.split(',').map(s => s.trim()).filter(s => s)) {
      const match = entry.match(/^([A-Z]+):(=)?([+-]?\d+)$/i);
      if (!match) continue;
      const key = statKeyMap[match[1].toUpperCase()];
      if (!key) continue;
      const mode = match[2] === '=' ? 5 : 2;
      changes.push({ key, mode, priority: null, value: String(Number(match[3])) });
    }
    return changes;
  }

  static _buildCprAe(name, changes, vehicleActorId, positionId) {
    const cats = {};
    const situational = {};
    changes.forEach((_, i) => {
      cats[String(i)] = 'stat';
      situational[String(i)] = { isSituational: false, onByDefault: false };
    });
    return {
      name,
      type: 'base',
      system: {},
      img: 'modules/mmutons-cyberpunk-red-vas/assets/AE.svg',
      changes,
      disabled: false,
      transfer: true,
      tint: '#ffffff',
      description: '',
      origin: null,
      statuses: [],
      sort: 0,
      duration: {
        combat: null, rounds: null, seconds: null,
        startRound: null, startTime: null, startTurn: null, turns: null
      },
      flags: {
        'cyberpunk-red-core': {
          changes: { cats, situational }
        },
        'mmutons-cyberpunk-red-vas': {
          managedBy: vehicleActorId,
          positionId
        }
      }
    };
  }

  static _reconcileEffectsLocks = new Set();
  static _reconcileEffectsDirty = new Set();

  static async reconcileEffects(actor) {
    if (!game.user.isGM) return;
    if (VehicleSheet._reconcileEffectsLocks.has(actor.id)) {
      VehicleSheet._reconcileEffectsDirty.add(actor.id);
      return;
    }
    VehicleSheet._reconcileEffectsLocks.add(actor.id);
    try {
      let passes = 0;
      do {
        VehicleSheet._reconcileEffectsDirty.delete(actor.id);
        await VehicleSheet._reconcileEffectsRun(actor);
      } while (VehicleSheet._reconcileEffectsDirty.has(actor.id) && ++passes < 10);
    } finally {
      VehicleSheet._reconcileEffectsLocks.delete(actor.id);
      VehicleSheet._reconcileEffectsDirty.delete(actor.id);
    }
  }

  static async _reconcileEffectsRun(actor) {
    try {
      const positions = actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || [];

      const desired = new Map();
      for (const pos of positions) {
        const changes = VehicleSheet._parseStatMods(pos.statMods);
        if (pos.matchVehicleMove) {
          const vehicleMove = actor.system.stats?.move?.value ?? 0;
          changes.push({ key: 'system.stats.move.value', mode: 5, priority: null, value: String(vehicleMove) });
        }
        if (changes.length === 0) continue;
        for (const uuid of (pos.occupants || [])) {
          if (VehicleSheet._isDemonUuid(uuid)) continue;
          desired.set(uuid, { name: `VAS: ${pos.name}`, changes, positionId: pos.id });
        }
      }

      const affectedActors = game.actors.filter(a =>
        desired.has(a.uuid) ||
        a.effects.some(e => e.getFlag('mmutons-cyberpunk-red-vas', 'managedBy') === actor.id)
      );

      for (const occupantActor of affectedActors) {
        const toDelete = occupantActor.effects
          .filter(e => e.getFlag('mmutons-cyberpunk-red-vas', 'managedBy') === actor.id)
          .map(e => e.id);

        if (toDelete.length > 0) {
          await occupantActor.deleteEmbeddedDocuments('ActiveEffect', toDelete, { render: false });
        }

        const effectData = desired.get(occupantActor.uuid);
        if (effectData) {
          await occupantActor.createEmbeddedDocuments('ActiveEffect', [
            VehicleSheet._buildCprAe(effectData.name, effectData.changes, actor.id, effectData.positionId)
          ], { render: false });
        }
      }
      const vehicleAeIds = actor.effects
        .filter(e => e.getFlag('mmutons-cyberpunk-red-vas', 'occupantMovePos') !== undefined || e.getFlag('mmutons-cyberpunk-red-vas', 'occupantRefPos') !== undefined)
        .map(e => e.id);
      if (vehicleAeIds.length > 0) {
        await actor.deleteEmbeddedDocuments('ActiveEffect', vehicleAeIds);
      }

      for (const pos of positions) {
        if (!pos.matchOccupantMove || !pos.occupants?.length) continue;
        const uuid = pos.occupants[0];
        if (!uuid.startsWith('Actor.')) continue;
        const occupantActor = game.actors.get(uuid.split('.')[1]);
        if (!occupantActor || VehicleSheet._isDemon(occupantActor)) continue;
        const occupantMove = occupantActor.system.stats?.move?.value ?? 0;
        await actor.createEmbeddedDocuments('ActiveEffect', [{
          name: `VAS: ${pos.name} (Pilot MOVE)`,
          type: 'base',
          system: {},
          img: 'modules/mmutons-cyberpunk-red-vas/assets/AE.svg',
          changes: [{ key: 'system.stats.move.value', mode: 5, priority: null, value: String(occupantMove) }],
          disabled: false,
          transfer: true,
          tint: '#ffffff',
          description: '',
          origin: null,
          statuses: [],
          sort: 0,
          duration: { combat: null, rounds: null, seconds: null, startRound: null, startTime: null, startTurn: null, turns: null },
          flags: {
            'cyberpunk-red-core': { changes: { cats: { '0': 'stat' }, situational: { '0': { isSituational: false, onByDefault: false } } } },
            'mmutons-cyberpunk-red-vas': { occupantMovePos: pos.id }
          }
        }]);
      }

      for (const pos of positions) {
        if (!pos.matchOccupantRef || !pos.occupants?.length) continue;
        const uuid = pos.occupants[0];
        if (!uuid.startsWith('Actor.')) continue;
        const occupantActor = game.actors.get(uuid.split('.')[1]);
        if (!occupantActor || VehicleSheet._isDemon(occupantActor)) continue;
        const occupantRef = occupantActor.system.stats?.ref?.value ?? 0;
        await actor.createEmbeddedDocuments('ActiveEffect', [{
          name: `VAS: ${pos.name} (Driver REF)`,
          type: 'base',
          system: {},
          img: 'modules/mmutons-cyberpunk-red-vas/assets/AE.svg',
          changes: [{ key: 'system.stats.ref.value', mode: 5, priority: null, value: String(occupantRef) }],
          disabled: false,
          transfer: true,
          tint: '#ffffff',
          description: '',
          origin: null,
          statuses: [],
          sort: 0,
          duration: { combat: null, rounds: null, seconds: null, startRound: null, startTime: null, startTurn: null, turns: null },
          flags: {
            'cyberpunk-red-core': { changes: { cats: { '0': 'stat' }, situational: { '0': { isSituational: false, onByDefault: false } } } },
            'mmutons-cyberpunk-red-vas': { occupantRefPos: pos.id }
          }
        }]);
      }

    } catch (error) {
      console.error('VAS | reconcileEffects error:', error);
    }
  }

  static async cleanupOrphanEffects() {
    if (!game.user.isGM) {
      ui.notifications?.warn('VAS: only a GM can run the effect cleanup.');
      return 0;
    }

    const vehicleCache = new Map();
    const getVehicleInfo = (vehicleId) => {
      if (vehicleCache.has(vehicleId)) return vehicleCache.get(vehicleId);
      const veh = game.actors.get(vehicleId);
      const positions = veh?.getFlag('mmutons-cyberpunk-red-vas', 'positions') || [];
      const validOccupants = new Set();
      for (const pos of positions) {
        const hasOccupantEffect = VehicleSheet._parseStatMods(pos.statMods).length > 0 || pos.matchVehicleMove;
        if (!hasOccupantEffect) continue;
        for (const uuid of (pos.occupants || [])) validOccupants.add(uuid);
      }
      const validMove = new Set(positions.filter(p => p.matchOccupantMove && p.occupants?.length).map(p => p.id));
      const validRef = new Set(positions.filter(p => p.matchOccupantRef && p.occupants?.length).map(p => p.id));
      const info = { exists: !!veh, validOccupants, validMove, validRef };
      vehicleCache.set(vehicleId, info);
      return info;
    };

    let removed = 0;
    for (const actor of game.actors) {
      const toDelete = [];
      for (const e of actor.effects) {
        const managedBy = e.getFlag('mmutons-cyberpunk-red-vas', 'managedBy');
        const movePos = e.getFlag('mmutons-cyberpunk-red-vas', 'occupantMovePos');
        const refPos = e.getFlag('mmutons-cyberpunk-red-vas', 'occupantRefPos');
        if (managedBy) {
          const info = getVehicleInfo(managedBy);
          if (!info.exists || !info.validOccupants.has(actor.uuid)) toDelete.push(e.id);
        } else if (movePos !== undefined) {
          const info = getVehicleInfo(actor.id);
          if (!info.exists || !info.validMove.has(movePos)) toDelete.push(e.id);
        } else if (refPos !== undefined) {
          const info = getVehicleInfo(actor.id);
          if (!info.exists || !info.validRef.has(refPos)) toDelete.push(e.id);
        }
      }
      if (toDelete.length) {
        try {
          await actor.deleteEmbeddedDocuments('ActiveEffect', toDelete, { render: false });
          removed += toDelete.length;
        } catch (err) {
          console.error('VAS | cleanupOrphanEffects error on', actor.name, err);
        }
      }
    }

    ui.notifications?.info(`VAS: removed ${removed} orphaned seat effect(s).`);
    return removed;
  }

  async _grantVehicleAccess(occupantUuid, positionId) {
    await VehicleSheet.reconcilePermissions(this.actor);
  }

  async _revokeVehicleAccess(occupantUuid) {
    await VehicleSheet.reconcilePermissions(this.actor);
  }

  async _syncOccupantAccess(positions = []) {
    await VehicleSheet.reconcilePermissions(this.actor);
    await VehicleSheet.reconcileEffects(this.actor);
  }

  async _onDropActor(event, actor) {
    if (!this.actor.isOwner || !actor || actor.uuid === this.actor.uuid) return null;

    const posId = event.target.closest('[data-position-id]')?.dataset.positionId;
    if (!posId) return null;

    const positions = foundry.utils.deepClone(
      this.actor.getFlag('mmutons-cyberpunk-red-vas', 'positions') || []
    );

    positions.forEach(p => {
      p.occupants = (p.occupants || []).filter(u => u !== actor.uuid);
    });

    const targetPos = positions.find(p => p.id === posId);
    if (targetPos) {
      const maxOccupants = targetPos.maxOccupants || 1;
      if (targetPos.occupants.length > maxOccupants) return null;
      targetPos.occupants.push(actor.uuid);
    }

    await this.actor.setFlag('mmutons-cyberpunk-red-vas', 'positions', positions);
    await this._grantVehicleAccess(actor.uuid, posId);
    return actor;
  }

  async _onDropItem(event, item) {
    if (!this.actor.isOwner || !item) return null;
    if (item.actor?.uuid === this.actor.uuid) {
      await this._onSortItem(event, item);
      return item;
    }

    const sourceActor = item.actor?.isOwner && !item.actor.pack ? item.actor : null;
    const amount = item.system.amount;
    const holdsItems = sourceActor?.items.some(i => i.flags['mmutons-cyberpunk-red-weight-system']?.containedIn === item.id);
    const existing = Number.isFinite(amount) && !holdsItems
      ? this.actor.items.find(i => i.name === item.name && i.type === item.type && Number.isFinite(i.system.amount))
      : null;

    let result = existing;
    if (existing) {
      await existing.update({ 'system.amount': existing.system.amount + (amount || 1) });
    } else {
      const itemData = item.toObject();
      foundry.utils.deleteProperty(itemData, 'flags.mmutons-cyberpunk-red-vas');
      [result] = await this.actor.createEmbeddedDocuments('Item', [itemData], { keepId: !this.actor.items.has(item.id) });
    }

    if (result && sourceActor) {
      const installed = item.system.hasInstalled ? item.recursiveGetAllInstalledItems() : [];
      const ids = [item.id, ...installed.filter(i => i.type !== 'ammo' || i.system.amount === 0).map(i => i.id)];
      await sourceActor.deleteEmbeddedDocuments('Item', ids, { unloadAmmo: false, deleteInstalled: true });
    }
    return result ?? null;
  }

  async _onDragStart(event) {
    const { occupantUuid, positionId, itemId } = event.currentTarget.dataset;

    if (occupantUuid) {
      event.dataTransfer.setData('text/plain', JSON.stringify({
        type: 'occupant',
        uuid: occupantUuid,
        fromPosition: positionId
      }));
      return;
    }

    const item = this.actor.items.get(itemId);
    if (!item) return;

    event.dataTransfer.setData('text/plain', JSON.stringify({
      ...item.toDragData(),
      system: { actorId: this.actor.id, tokenId: this.token?.id ?? null, data: item }
    }));
    event.dataTransfer.effectAllowed = 'copyMove';
  }

  async _onItemSplit(event) {
    event.preventDefault();
    event.stopPropagation();

    const itemId = event.currentTarget.closest('[data-item-id]')?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (!item) return;

    const currentAmount = item.system.amount || 1;
    if (currentAmount <= 1) return;

    DialogV2.wait({
      position: { width: 400 },
      window: { title: `Split ${item.name}` },
      content: `
        <div class="form-group">
          <label>Current Stack: ${currentAmount}</label>
        </div>
        <div class="form-group">
          <label>Amount to Split Off</label>
          <input type="number" name="splitAmount" value="1" min="1" max="${currentAmount - 1}" autofocus/>
        </div>`,
      buttons: [
        {
          action: 'split',
          icon: 'fas fa-scissors',
          label: 'Split',
          default: true,
          callback: async (_event, button) => {
            const splitAmount = Math.floor(Number(button.form.elements.splitAmount.value) || 1);
            if (splitAmount < 1 || splitAmount >= currentAmount) return;

            await item.update({ 'system.amount': currentAmount - splitAmount });

            const newItemData = item.toObject();
            newItemData.system.amount = splitAmount;
            delete newItemData._id;

            await this.actor.createEmbeddedDocuments('Item', [newItemData], { CPRsplitStack: true });
          }
        },
        { action: 'cancel', icon: 'fas fa-times', label: 'Cancel' }
      ]
    });
  }

  static _getTemplates() {
    return foundry.utils.deepClone(
      game.settings.get('mmutons-cyberpunk-red-vas', 'positionTemplates') || []
    );
  }

  static async _saveTemplates(templates) {
    await game.settings.set('mmutons-cyberpunk-red-vas', 'positionTemplates', templates);
  }

  static async seedDefaultTemplates() {
    if (game.settings.get('mmutons-cyberpunk-red-vas', 'templatesSeeded')) return;
    const existing = game.settings.get('mmutons-cyberpunk-red-vas', 'positionTemplates') || [];
    await game.settings.set('mmutons-cyberpunk-red-vas', 'positionTemplates', [...DEFAULT_TEMPLATES, ...existing]);
    await game.settings.set('mmutons-cyberpunk-red-vas', 'templatesSeeded', true);
  }

  static _templateFields(t) {
    return {
      id: t.id || foundry.utils.randomID(),
      name: t.name || 'Unnamed Template',
      builtIn: t.builtIn || false,
      maxOccupants: Number(t.maxOccupants) || 1,
      canControlWeapons: t.canControlWeapons || false,
      bulletproofGlass: t.bulletproofGlass || false,
      glassHpMax: Number(t.glassHpMax) || 0,
      skills: t.skills || '',
      statMods: t.statMods || '',
      matchVehicleMove: t.matchVehicleMove || false,
      matchOccupantMove: t.matchOccupantMove || false,
      matchOccupantRef: t.matchOccupantRef || false,
      grantsTokenControl: t.grantsTokenControl || false
    };
  }

  static _showTemplatePicker(editForm) {
    const templates = VehicleSheet._getTemplates();
    const content = templates.length > 0
      ? templates.map(t => `<a class="vas-template-pick" data-id="${esc(t.id)}">${esc(t.name)}</a>`).join('')
      : '<p class="vas-no-templates">No templates saved</p>';

    DialogV2.wait({
      classes: ['vas-dialog'],
      position: { width: 400 },
      window: { title: 'Position Templates' },
      content: `<div class="vas-template-picker">${content}</div>`,
      buttons: [
        {
          action: 'save',
          icon: 'fas fa-save',
          label: 'Save Current',
          callback: () => VehicleSheet._saveCurrentAsTemplate(editForm)
        },
        {
          action: 'manage',
          icon: 'fas fa-cog',
          label: 'Manage',
          callback: () => VehicleSheet.openTemplateManager()
        },
        { action: 'cancel', label: 'Cancel', default: true }
      ],
      render: (_event, dialog) => {
        dialog.element.querySelectorAll('.vas-template-pick').forEach(el => el.addEventListener('click', () => {
          const template = templates.find(t => t.id === el.dataset.id);
          if (!template) return;
          VehicleSheet._applyTemplateToForm(editForm, template);
          dialog.close();
        }));
      }
    });
  }

  static _applyTemplateToForm(form, template) {
    const fields = form.elements;
    fields.name.value = template.name;
    fields.maxOccupants.value = template.maxOccupants || 1;
    fields.glassHpMax.value = template.glassHpMax || 0;
    fields.skills.value = template.skills || '';
    fields.statMods.value = template.statMods || '';
    for (const key of ['canControlWeapons', 'bulletproofGlass', 'matchVehicleMove', 'matchOccupantMove', 'matchOccupantRef', 'grantsTokenControl']) {
      fields[key].checked = template[key] || false;
    }
    form.querySelector('.glass-hp-group').style.display = template.bulletproofGlass ? '' : 'none';
  }

  static _saveCurrentAsTemplate(form) {
    const fd = new FormDataExtended(form).object;

    DialogV2.wait({
      classes: ['vas-dialog'],
      position: { width: 400 },
      window: { title: 'Save as Template' },
      content: `
        <div class="form-group">
          <label>Template Name</label>
          <input type="text" name="templateName" value="${esc(fd.name)}" autofocus/>
        </div>`,
      buttons: [
        {
          action: 'save',
          icon: 'fas fa-save',
          label: 'Save',
          default: true,
          callback: async (_event, button) => {
            const name = button.form.elements.templateName.value || 'Unnamed Template';
            const templates = VehicleSheet._getTemplates();
            templates.push(VehicleSheet._templateFields({ ...fd, id: foundry.utils.randomID(), name }));
            await VehicleSheet._saveTemplates(templates);
            ui.notifications.info(`Template "${name}" saved`);
          }
        },
        { action: 'cancel', label: 'Cancel' }
      ]
    });
  }

  static openTemplateManager() {
    const templates = VehicleSheet._getTemplates();
    const reopen = () => VehicleSheet.openTemplateManager();
    const content = templates.length > 0
      ? templates.map(t => `
        <div class="vas-template-entry" data-id="${esc(t.id)}">
          <span class="vas-template-entry-name">${esc(t.name)}</span>
          <div class="vas-template-entry-controls">
            <a class="template-edit" data-id="${esc(t.id)}" title="Edit"><i class="fas fa-edit"></i></a>
            <a class="template-delete" data-id="${esc(t.id)}" title="Delete"><i class="fas fa-trash"></i></a>
          </div>
        </div>`).join('')
      : '<p class="vas-no-templates">No templates saved</p>';

    DialogV2.wait({
      classes: ['vas-dialog'],
      position: { width: 400 },
      window: { title: 'Manage Position Templates' },
      content: `<div class="vas-template-manager">${content}</div>`,
      buttons: [
        {
          action: 'add',
          icon: 'fas fa-plus',
          label: 'New Template',
          callback: () => VehicleSheet._editTemplateDialog(null, reopen)
        },
        { action: 'done', label: 'Close', default: true }
      ],
      render: (_event, dialog) => {
        dialog.element.querySelectorAll('.template-edit').forEach(el => el.addEventListener('click', () => {
          const template = VehicleSheet._getTemplates().find(t => t.id === el.dataset.id);
          if (!template) return;
          dialog.close();
          VehicleSheet._editTemplateDialog(template, reopen);
        }));
        dialog.element.querySelectorAll('.template-delete').forEach(el => el.addEventListener('click', async () => {
          if (!await confirmDelete('Delete Template', 'Delete this template?')) return;
          await VehicleSheet._saveTemplates(VehicleSheet._getTemplates().filter(t => t.id !== el.dataset.id));
          dialog.close();
          reopen();
        }));
      }
    });
  }

  static _editTemplateDialog(template, onComplete) {
    const t = template || { id: foundry.utils.randomID(), name: '', builtIn: false };

    DialogV2.wait({
      classes: ['vas-dialog'],
      position: { width: 400 },
      window: { title: template ? `Edit Template: ${t.name}` : 'New Template' },
      content: `
        <div class="form-group">
          <label>Template Name</label>
          <input type="text" name="name" value="${esc(t.name)}"/>
        </div>
        ${positionFields(t)}`,
      buttons: [
        {
          action: 'save',
          icon: 'fas fa-save',
          label: 'Save',
          default: true,
          callback: async (_event, button) => {
            const fd = new FormDataExtended(button.form).object;
            const templates = VehicleSheet._getTemplates();
            const updated = VehicleSheet._templateFields({ ...fd, id: t.id, builtIn: t.builtIn });
            const idx = templates.findIndex(x => x.id === t.id);
            if (idx >= 0) templates[idx] = updated;
            else templates.push(updated);
            await VehicleSheet._saveTemplates(templates);
            onComplete?.();
          }
        },
        { action: 'cancel', label: 'Cancel', callback: () => { onComplete?.(); } }
      ],
      render: (_event, dialog) => activatePositionFields(dialog.element.querySelector('form'))
    });
  }

  static exportTemplates() {
    const templates = VehicleSheet._getTemplates();
    const json = JSON.stringify(templates, null, 2);
    console.log('VAS | Position Templates Export:');
    console.log(json);
    return json;
  }

  static async importTemplates(data) {
    const templates = typeof data === 'string' ? JSON.parse(data) : data;
    if (!Array.isArray(templates)) {
      console.error('VAS | Import data must be an array of templates');
      return;
    }
    const existing = VehicleSheet._getTemplates();
    const existingIds = new Set(existing.map(t => t.id));
    const incoming = templates.map(t => VehicleSheet._templateFields({
      ...t,
      id: existingIds.has(t.id) ? foundry.utils.randomID() : (t.id || foundry.utils.randomID())
    }));
    await VehicleSheet._saveTemplates([...existing, ...incoming]);
    console.log(`VAS | Imported ${incoming.length} template(s)`);
    ui.notifications.info(`Imported ${incoming.length} template(s)`);
  }
}
