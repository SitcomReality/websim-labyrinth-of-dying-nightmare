export class Screen {
    constructor(screenManager, elementId) {
        this.screenManager = screenManager;
        this.element = document.getElementById(elementId);
        if (!this.element) {
            console.error(`Screen element with id #${elementId} not found.`);
        }
    }

    async show(options) {
        return new Promise(resolve => {
            // Use 'flex' for centered content screens, 'block' otherwise
            const displayStyle = this.element.id === 'splash-screen' || this.element.id === 'character-select-screen' ? 'flex' : 'block';
            this.element.style.display = displayStyle;
            this.element.style.opacity = '0';
            this.element.getBoundingClientRect(); // Force reflow
            this.element.style.transition = 'opacity 0.3s ease-in-out';
            this.element.style.opacity = '1';
            setTimeout(resolve, 300);
        });
    }

    async hide() {
         return new Promise(resolve => {
            this.element.style.transition = 'opacity 0.3s ease-in-out';
            this.element.style.opacity = '0';
            setTimeout(() => {
                this.element.style.display = 'none';
                resolve();
            }, 300);
        });
    }

    update(deltaTime) {}
}

