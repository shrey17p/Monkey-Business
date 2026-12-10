import { GAME_STATES } from './utils/Constants.js';

/**
 * GameManager — Central state machine, chapter tracking, game flags.
 */
export class GameManager {
    constructor() {
        this.currentState  = GAME_STATES.MAIN_MENU;
        this.previousState = null;
        this.chapter = 0;

        this.flags = {};
        this._listeners = {};   // state → callback[]
    }

    init() {
        this.flags = {
            carInspected:       false,
            trailDiscovered:    false,
            villageDiscovered:  false,
            escapePossible:     false,
            gameComplete:       false,
        };
    }

    // ── State Machine ────────────────────────────────────

    setState(newState) {
        if (this.currentState === newState) return;
        const old = this.currentState;
        this.previousState = old;
        this.currentState  = newState;
        console.log(`[GameManager] ${old} → ${newState}`);
        this._fire(newState, old);
        this._fire('*', old);
    }

    getState() { return this.currentState; }

    isState(...states) { return states.includes(this.currentState); }

    onStateChange(state, cb) {
        (this._listeners[state] ??= []).push(cb);
    }

    _fire(key, oldState) {
        const list = this._listeners[key];
        if (list) for (const cb of list) cb(oldState, this.currentState);
    }

    // ── Flags ────────────────────────────────────────────

    setFlag(key, value) { this.flags[key] = value; }
    getFlag(key)        { return this.flags[key]; }

    // ── Chapters ─────────────────────────────────────────

    setChapter(ch)  { this.chapter = ch; console.log(`[GameManager] Chapter ${ch}`); }
    getChapter()    { return this.chapter; }
}
