export class InputManager {
    constructor(container) {
        this.container = container;
        this.listeners = {};
        this.keys = new Set();
        this.mouseButtons = new Set();
        this.setupListeners();
    }

    setupListeners() {
        window.addEventListener('keydown', (e) => {
            this.keys.add(e.code);
            this.emit('keydown', e)
        });
        window.addEventListener('keyup', (e) => {
            this.keys.delete(e.code);
            this.emit('keyup', e)
        });
        
        this.container.addEventListener('mousemove', (e) => this.emit('mousemove', e));
        this.container.addEventListener('mousedown', (e) => {
            this.mouseButtons.add(e.button);
            this.emit('mousedown', e)
        });
        this.container.addEventListener('mouseup', (e) => {
            this.mouseButtons.delete(e.button);
            this.emit('mouseup', e)
        });
        this.container.addEventListener('wheel', (e) => this.emit('wheel', e));
        this.container.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    on(event, callback) {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
    }

    isKeyPressed(code) {
        return this.keys.has(code);
    }

    isMouseButtonPressed(button) {
        return this.mouseButtons.has(button);
    }

    emit(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(callback => callback(data));
        }
    }
}