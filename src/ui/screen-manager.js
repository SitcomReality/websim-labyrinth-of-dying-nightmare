export class ScreenManager {
    constructor(container) {
        this.container = container;
        this.screens = {};
        this.activeScreen = null;
        this.isTransitioning = false;
    }

    add(name, screenInstance) {
        this.screens[name] = screenInstance;
        // Don't append to container, assume elements are in HTML.
    }

    async transitionTo(name, options) {
        if (this.isTransitioning) return;

        const nextScreen = this.screens[name];
        if (!nextScreen || nextScreen === this.activeScreen) {
            return;
        }

        this.isTransitioning = true;

        const oldScreen = this.activeScreen;

        if (oldScreen) {
            await oldScreen.hide(); 
        }

        this.activeScreen = nextScreen;
        await nextScreen.show(options);

        this.isTransitioning = false;
    }
}