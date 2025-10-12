import { Screen } from '../screen.js';
import { GameUIManager } from '../game-ui/game-ui-manager.js';

export class GameplayScreen extends Screen {
    constructor(screenManager) {
        super(screenManager, 'gameplay-screen');
        this.uiManager = null;
        this.gameUIContainer = document.getElementById('game-ui-container');
    }

    async show(options) {
        if (!this.uiManager) {
            this.uiManager = new GameUIManager(this.gameUIContainer, window.app);
        }
        
        // Store the kit for restart functionality
        if (options?.kit) {
            this.uiManager.setKit(options.kit);
        }

        this.uiManager.show();
        
        // Gameplay screen doesn't have a background, it reveals the canvas
        this.element.style.background = 'transparent';
        this.element.style.display = 'block';
        // Ensure the WebGL canvas is resized/reflowed when the screen becomes visible
        // (container may have been sized while hidden, so force a resize)
        window.requestAnimationFrame(() => window.app?.sceneManager?.handleResize());
        return Promise.resolve();
    }

    async hide() {
        if (this.uiManager) {
            this.uiManager.hide();
        }
        this.element.style.display = 'none';
        return Promise.resolve();
    }
}