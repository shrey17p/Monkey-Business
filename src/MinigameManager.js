/**
 * MinigameManager — Handles the 3 interactive challenges:
 * 1. Lockpicking (sweet-spot tension, wrong attempts emit noise)
 * 2. Electrical Panel Puzzle (toggle breakers to match target power state)
 * 3. Combination Lock (enter 3-digit code from environmental clues)
 */
export class MinigameManager {
    constructor() {
        this.isActive = false;
        this.modal = null;
        this.titleEl = null;
        this.instrEl = null;
        this.contentEl = null;
        this.feedbackEl = null;

        this.input = null;
        this.audio = null;
        this._onNoise = null;
        this._onComplete = null;
        this._onCancel = null;
    }

    init({ input, audio, onNoise }) {
        this.input = input;
        this.audio = audio;
        this._onNoise = onNoise;

        this.modal = document.getElementById('minigame-modal');
        this.titleEl = document.getElementById('minigame-title');
        this.instrEl = document.getElementById('minigame-instructions');
        this.contentEl = document.getElementById('minigame-content');
        this.feedbackEl = document.getElementById('minigame-feedback');

        document.getElementById('minigame-cancel').addEventListener('click', () => this.cancel());
    }

    start(type, { onComplete, onCancel, code = '472' }) {
        if (this.isActive) return;
        this.isActive = true;
        this._onComplete = onComplete;
        this._onCancel = onCancel;
        this.feedbackEl.textContent = '';

        this.input?.exitPointerLock();
        this.modal.style.display = 'flex';

        if (type === 'lockpick') {
            this._buildLockpick();
        } else if (type === 'electrical') {
            this._buildElectrical();
        } else if (type === 'combination') {
            this._buildCombination(code);
        }
    }

    cancel() {
        if (!this.isActive) return;
        this.isActive = false;
        this.modal.style.display = 'none';
        this.contentEl.innerHTML = '';
        this.input?.requestPointerLock();
        this._onCancel?.();
    }

    _succeed(msg) {
        this.feedbackEl.style.color = '#7ae88e';
        this.feedbackEl.textContent = msg;
        this.audio?.playSound('pickup', { volume: 0.55 });
        setTimeout(() => {
            this.isActive = false;
            this.modal.style.display = 'none';
            this.contentEl.innerHTML = '';
            this.input?.requestPointerLock();
            this._onComplete?.();
        }, 700);
    }

    // ── 1. LOCKPICKING ───────────────────────────────────

    _buildLockpick() {
        this.titleEl.textContent = 'LOCKPICKING — STORAGE CAGE';
        this.instrEl.textContent = 'Slide the pick to find the sweet spot, then click TEST TENSION. Wrong turns create noise and may alert villagers.';

        const targetAngle = Math.floor(Math.random() * 140) - 70; // -70 to +70
        let currentAngle = 0;

        this.contentEl.innerHTML = `
            <div class="lockpick-stage">
                <div class="lock-cylinder" id="lock-cyl">
                    <div class="lock-keyhole" id="lock-hole"></div>
                </div>
                <input type="range" min="-90" max="90" value="0" class="lock-pick-slider" id="lock-slider">
                <div style="margin-top:16px;">
                    <button class="inv-action-btn" id="lock-test-btn">TEST TENSION</button>
                </div>
            </div>
        `;

        const slider = document.getElementById('lock-slider');
        const hole = document.getElementById('lock-hole');
        const btn = document.getElementById('lock-test-btn');

        slider.addEventListener('input', () => {
            currentAngle = Number(slider.value);
            hole.style.transform = `translate(-50%, -50%) rotate(${currentAngle}deg)`;
        });

        btn.addEventListener('click', () => {
            const diff = Math.abs(currentAngle - targetAngle);
            if (diff <= 14) {
                hole.style.transform = `translate(-50%, -50%) rotate(${currentAngle + 35}deg)`;
                this._succeed('Click! The padlock popped open.');
            } else {
                this.audio?.playSound('lock_fail', { volume: 0.5 });
                this._onNoise?.(22); // Alerts nearby villagers
                const hint = diff < 32 ? 'Close! Subtle resistance felt...' : 'Pin jammed! Too far from the sweet spot.';
                this.feedbackEl.style.color = '#e58e5d';
                this.feedbackEl.textContent = `${hint} (Noise emitted!)`;
            }
        });
    }

    // ── 2. ELECTRICAL PUZZLE ─────────────────────────────

    _buildElectrical() {
        this.titleEl.textContent = 'ELECTRICAL PANEL — SHED LOCK';
        this.instrEl.textContent = 'Route power to the magnetic shed lock: activate breakers to match EXACTLY 12V (Breaker values: 2V, 4V, 5V, 6V).';

        const values = [2, 4, 5, 6]; // 2 + 4 + 6 = 12V (unique solution!)
        const states = [false, false, false, false];

        this.contentEl.innerHTML = `
            <div class="wire-grid" id="wire-grid"></div>
            <div style="text-align:center;margin-top:14px;font-size:0.85rem;color:#aaa;">
                Current Output: <span id="elec-voltage" style="color:#e5b87b;font-family:monospace;">0V / 12V</span>
            </div>
        `;

        const grid = document.getElementById('wire-grid');
        const voltEl = document.getElementById('elec-voltage');

        const updateVoltage = () => {
            const sum = states.reduce((acc, on, i) => acc + (on ? values[i] : 0), 0);
            voltEl.textContent = `${sum}V / 12V`;
            if (sum === 12) {
                this._succeed('Power restored! The shed door unlocked.');
            } else if (sum > 12) {
                this.feedbackEl.style.color = '#e56d5d';
                this.feedbackEl.textContent = 'Overload! Reduce voltage to exactly 12V.';
            } else {
                this.feedbackEl.textContent = '';
            }
        };

        values.forEach((v, idx) => {
            const card = document.createElement('div');
            card.className = 'switch-card';
            card.innerHTML = `
                <div class="switch-led"></div>
                <div style="font-size:0.9rem;color:#ddd;">BREAKER ${idx + 1}</div>
                <div style="font-size:0.75rem;color:#888;margin-top:4px;">+${v}V</div>
            `;
            card.addEventListener('click', () => {
                states[idx] = !states[idx];
                card.classList.toggle('on', states[idx]);
                this.audio?.playSound('interact', { volume: 0.4 });
                updateVoltage();
            });
            grid.appendChild(card);
        });
    }

    // ── 3. COMBINATION LOCK ──────────────────────────────

    _buildCombination(targetCode) {
        this.titleEl.textContent = 'COMBINATION SAFE';
        this.instrEl.textContent = 'Enter the 3-digit combination found in the village house note.';

        const digits = [0, 0, 0];

        this.contentEl.innerHTML = `
            <div class="combo-dials" id="combo-dials"></div>
            <div style="text-align:center;">
                <button class="inv-action-btn" id="combo-unlock-btn">UNLOCK</button>
            </div>
        `;

        const dialsEl = document.getElementById('combo-dials');

        for (let i = 0; i < 3; i++) {
            const dial = document.createElement('div');
            dial.className = 'combo-dial';
            dial.innerHTML = `
                <button data-dir="1">▲</button>
                <div class="combo-digit" id="digit-${i}">0</div>
                <button data-dir="-1">▼</button>
            `;
            dial.querySelectorAll('button').forEach(b => {
                b.addEventListener('click', () => {
                    const dir = Number(b.dataset.dir);
                    digits[i] = (digits[i] + dir + 10) % 10;
                    document.getElementById(`digit-${i}`).textContent = String(digits[i]);
                    this.audio?.playSound('interact', { volume: 0.3 });
                });
            });
            dialsEl.appendChild(dial);
        }

        document.getElementById('combo-unlock-btn').addEventListener('click', () => {
            const entered = digits.join('');
            if (entered === String(targetCode)) {
                this._succeed('The safe door swung open!');
            } else {
                this.audio?.playSound('lock_fail', { volume: 0.45 });
                this.feedbackEl.style.color = '#e56d5d';
                this.feedbackEl.textContent = 'Wrong combination. Look for clues in the houses.';
            }
        });
    }
}
