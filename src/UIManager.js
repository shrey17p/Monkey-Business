/**
 * UIManager — Controls all HUD elements, menus, prompts, subtitles,
 * modals (note reader, game over, ending), and repair/stealth indicators.
 */
export class UIManager {
    constructor() {
        this.elements = {};
        this._subtitleTimeout = null;
        this._queuedTimeouts = [];
        this.isNoteOpen = false;
    }

    init() {
        this.elements = {
            mainMenu:          document.getElementById('main-menu'),
            loadingScreen:     document.getElementById('loading-screen'),
            loadingFill:       document.querySelector('.loading-fill'),
            hud:               document.getElementById('hud'),
            crosshair:         document.getElementById('crosshair'),
            interactionPrompt: document.getElementById('interaction-prompt'),
            objectiveTracker:  document.getElementById('objective-tracker'),
            subtitleContainer: document.getElementById('subtitle-container'),
            healthFill:        document.getElementById('health-fill'),
            stealthIndicator:  document.getElementById('stealth-indicator'),
            weaponInfo:        document.getElementById('weapon-info'),
            ammoCount:         document.getElementById('ammo-count'),
            flashlightStatus:  document.getElementById('flashlight-status'),
            repairProgress:    document.getElementById('repair-progress'),
            repairFill:        document.getElementById('repair-fill'),
            damageFlash:       document.getElementById('damage-flash'),
            noteModal:         document.getElementById('note-modal'),
            noteTitle:         document.getElementById('note-title'),
            noteBody:          document.getElementById('note-body'),
            pointerLockPrompt: document.getElementById('pointer-lock-prompt'),
            gameoverScreen:    document.getElementById('gameover-screen'),
            endingScreen:      document.getElementById('ending-screen'),
        };
    }

    // ── Menu & Overlays ──────────────────────────────────

    showMainMenu()  { this.elements.mainMenu.style.display = 'flex'; this.elements.hud.style.display = 'none'; }
    hideMainMenu()  { this.elements.mainMenu.style.display = 'none'; }
    showLoading()   { this.elements.loadingScreen.style.display = 'flex'; this.setLoadingProgress(0); }
    hideLoading()   { this.elements.loadingScreen.style.display = 'none'; }
    setLoadingProgress(p) { this.elements.loadingFill.style.width = `${p}%`; }

    showGameOver()  { this.elements.gameoverScreen.style.display = 'flex'; this.hideHUD(); }
    hideGameOver()  { this.elements.gameoverScreen.style.display = 'none'; }
    showEnding()    { this.elements.endingScreen.style.display = 'flex'; this.hideHUD(); }
    hideEnding()    { this.elements.endingScreen.style.display = 'none'; }

    // ── HUD ──────────────────────────────────────────────

    showHUD() { this.elements.hud.style.display = 'block'; }
    hideHUD() { this.elements.hud.style.display = 'none'; }

    // ── Interaction Prompt ───────────────────────────────

    showPrompt(text) {
        this.elements.interactionPrompt.textContent = text;
        this.elements.interactionPrompt.classList.add('visible');
        this.elements.crosshair.classList.add('interactable');
    }

    hidePrompt() {
        this.elements.interactionPrompt.classList.remove('visible');
        this.elements.crosshair.classList.remove('interactable');
    }

    // ── Subtitles ────────────────────────────────────────

    showSubtitle(text, duration = 4000) {
        if (this._subtitleTimeout) {
            clearTimeout(this._subtitleTimeout);
            this._subtitleTimeout = null;
        }
        this.elements.subtitleContainer.textContent = text;
        this.elements.subtitleContainer.classList.add('visible');

        this._subtitleTimeout = setTimeout(() => {
            this.elements.subtitleContainer.classList.remove('visible');
            this._subtitleTimeout = null;
        }, duration);
    }

    queueSubtitles(lines) {
        this._clearQueuedSubtitles();
        let accDelay = 0;
        for (const line of lines) {
            const dur = line.duration || 3500;
            const pause = line.delay || 0;
            accDelay += pause;
            const id = setTimeout(() => this.showSubtitle(line.text, dur), accDelay);
            this._queuedTimeouts.push(id);
            accDelay += dur + 450;
        }
    }

    _clearQueuedSubtitles() {
        for (const id of this._queuedTimeouts) clearTimeout(id);
        this._queuedTimeouts = [];
    }

    hideSubtitle() {
        this._clearQueuedSubtitles();
        if (this._subtitleTimeout) clearTimeout(this._subtitleTimeout);
        this.elements.subtitleContainer.classList.remove('visible');
    }

    // ── Objectives ───────────────────────────────────────

    setObjective(title, items) {
        let html = `<div class="objective-title">${title}</div>`;
        for (const item of items) {
            const cls = item.completed ? 'objective-item completed' : 'objective-item';
            html += `<div class="${cls}">${item.text}</div>`;
        }
        this.elements.objectiveTracker.innerHTML = html;
    }

    clearObjective() {
        this.elements.objectiveTracker.innerHTML = '';
    }

    // ── Health & Damage ──────────────────────────────────

    updateHealth(percent) {
        this.elements.healthFill.style.width = `${Math.max(0, percent)}%`;
        this.elements.healthFill.style.background = percent < 30
            ? 'linear-gradient(90deg, rgba(200,30,30,0.9), rgba(255,50,30,0.9))'
            : 'linear-gradient(90deg, rgba(180,50,40,0.8), rgba(220,90,60,0.85))';
    }

    flashDamage() {
        this.elements.damageFlash.classList.add('active');
        setTimeout(() => this.elements.damageFlash.classList.remove('active'), 240);
    }

    updateStealth(player) {
        if (!this.elements.stealthIndicator) return;
        if (player.isCrouching) this.elements.stealthIndicator.textContent = 'CROUCHING (LOW NOISE)';
        else if (player.isSprinting && player.isMoving) this.elements.stealthIndicator.textContent = 'SPRINTING (LOUD)';
        else this.elements.stealthIndicator.textContent = '';
    }

    // ── Weapon & Flashlight ──────────────────────────────

    updateWeaponInfo(name) {
        this.elements.weaponInfo.textContent = name || '';
    }

    updateAmmo(current) {
        this.elements.ammoCount.textContent = (current != null) ? `${current}` : '';
    }

    updateFlashlight(hasFlashlight, isOn) {
        if (!hasFlashlight) {
            this.elements.flashlightStatus.textContent = '';
            return;
        }
        this.elements.flashlightStatus.textContent = `[F] Flashlight: ${isOn ? 'ON' : 'OFF'}`;
    }

    // ── Repair Bar ───────────────────────────────────────

    showRepairBar(progress01) {
        this.elements.repairProgress.style.display = 'block';
        this.elements.repairFill.style.width = `${Math.min(100, progress01 * 100)}%`;
    }

    hideRepairBar() {
        this.elements.repairProgress.style.display = 'none';
        this.elements.repairFill.style.width = '0%';
    }

    // ── Note Reader ──────────────────────────────────────

    showNote(title, body, inputManager) {
        this.isNoteOpen = true;
        this.elements.noteTitle.textContent = title;
        this.elements.noteBody.textContent = body;
        this.elements.noteModal.style.display = 'flex';
        inputManager?.exitPointerLock();
    }

    hideNote(inputManager) {
        if (!this.isNoteOpen) return;
        this.isNoteOpen = false;
        this.elements.noteModal.style.display = 'none';
        inputManager?.requestPointerLock();
    }

    // ── Pointer Lock Prompt ──────────────────────────────

    showPointerLockPrompt() { this.elements.pointerLockPrompt.style.display = 'flex'; }
    hidePointerLockPrompt() { this.elements.pointerLockPrompt.style.display = 'none'; }

    // ── Crosshair ────────────────────────────────────────

    showCrosshair() { this.elements.crosshair.style.display = 'block'; }
    hideCrosshair() { this.elements.crosshair.style.display = 'none'; }
}
