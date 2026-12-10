/**
 * InputManager — Handles keyboard, mouse input, and pointer lock.
 */
export class InputManager {
    constructor() {
        this.keys = {};
        this.mouseMovement = { x: 0, y: 0 };
        this.mouseButtons = {};
        this.isPointerLocked = false;
        this.canvas = null;

        this._justPressed = new Set();
        this._previousKeys = {};

        // Bind handlers
        this._onKeyDown = this._onKeyDown.bind(this);
        this._onKeyUp = this._onKeyUp.bind(this);
        this._onMouseMove = this._onMouseMove.bind(this);
        this._onMouseDown = this._onMouseDown.bind(this);
        this._onMouseUp = this._onMouseUp.bind(this);
        this._onPointerLockChange = this._onPointerLockChange.bind(this);
    }

    init(canvas) {
        this.canvas = canvas;

        document.addEventListener('keydown', this._onKeyDown);
        document.addEventListener('keyup', this._onKeyUp);
        document.addEventListener('mousemove', this._onMouseMove);
        document.addEventListener('mousedown', this._onMouseDown);
        document.addEventListener('mouseup', this._onMouseUp);
        document.addEventListener('pointerlockchange', this._onPointerLockChange);
    }

    /**
     * Must be called once per frame BEFORE any system reads isKeyJustPressed.
     */
    update() {
        this._justPressed.clear();
        for (const key in this.keys) {
            if (this.keys[key] && !this._previousKeys[key]) {
                this._justPressed.add(key);
            }
        }
        this._previousKeys = { ...this.keys };
    }

    // ── Queries ──────────────────────────────────────────────

    isKeyDown(key) {
        return !!this.keys[key.toLowerCase()];
    }

    isKeyJustPressed(key) {
        return this._justPressed.has(key.toLowerCase());
    }

    isMouseButtonDown(button) {
        return !!this.mouseButtons[button];
    }

    // ── Pointer Lock ─────────────────────────────────────────

    requestPointerLock() {
        if (this.canvas && !this.isPointerLocked) {
            this.canvas.requestPointerLock();
        }
    }

    exitPointerLock() {
        if (this.isPointerLocked) {
            document.exitPointerLock();
        }
    }

    // ── Mouse ────────────────────────────────────────────────

    resetMouseMovement() {
        this.mouseMovement.x = 0;
        this.mouseMovement.y = 0;
    }

    // ── Event Handlers (private) ─────────────────────────────

    _onKeyDown(e) {
        const key = e.key.toLowerCase();
        this.keys[key] = true;

        // Prevent browser defaults for game keys
        if (['w', 'a', 's', 'd', ' ', 'tab', 'e', 'r', 'q', 'f1'].includes(key)) {
            e.preventDefault();
        }
    }

    _onKeyUp(e) {
        this.keys[e.key.toLowerCase()] = false;
    }

    _onMouseMove(e) {
        if (this.isPointerLocked) {
            this.mouseMovement.x += e.movementX;
            this.mouseMovement.y += e.movementY;
        }
    }

    _onMouseDown(e) {
        this.mouseButtons[e.button] = true;
    }

    _onMouseUp(e) {
        this.mouseButtons[e.button] = false;
    }

    _onPointerLockChange() {
        this.isPointerLocked = document.pointerLockElement === this.canvas;
    }

    // ── Cleanup ──────────────────────────────────────────────

    dispose() {
        document.removeEventListener('keydown', this._onKeyDown);
        document.removeEventListener('keyup', this._onKeyUp);
        document.removeEventListener('mousemove', this._onMouseMove);
        document.removeEventListener('mousedown', this._onMouseDown);
        document.removeEventListener('mouseup', this._onMouseUp);
        document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    }
}
