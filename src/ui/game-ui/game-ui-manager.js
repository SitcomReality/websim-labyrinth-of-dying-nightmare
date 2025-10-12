import { MenuButton } from './components/menu-button.js';
import { Menu } from './components/menu.js';
import { PlayerStats } from './components/player-stats.js';
import { Hotbar } from './components/hotbar.js';

export class GameUIManager {
    constructor(container, app) {
        this.container = container;
        this.app = app;
        this.lastSelectedKit = null;
        this.initComponents();
    }

    setKit(kit) {
        this.lastSelectedKit = kit;
    }

    initComponents() {
        this.menu = new Menu(this.container, this.app);
        this.menuButton = new MenuButton(this.container, () => this.openMainMenu());
        this.playerStats = new PlayerStats(this.container);
        this.hotbar = new Hotbar(this.container);

        // Example: Update stats
        this.playerStats.updateHealth(85, 100);
        this.playerStats.updateResource(60, 100);
    }

    openMainMenu() {
        const audioSubMenu = {
            title: 'Audio Settings',
            items: [
                { label: 'Master Volume', action: () => console.log('Adjust master') },
                { label: 'Music Volume', action: () => console.log('Adjust music') },
                { label: 'Back', action: 'back' },
            ]
        };

        const settingsMenu = {
            title: 'Settings',
            items: [
                { label: 'Audio', action: 'submenu', submenu: audioSubMenu },
                { label: 'Video', action: () => console.log('Video settings') },
                { label: 'Back', action: 'back' },
            ]
        };

        const mainMenu = {
            title: 'Game Menu',
            items: [
                { label: 'Return to Game', action: 'close' },
                { label: 'Restart Level', action: () => {
                    this.menu.closeAll();
                    this.app.startNewGame(this.lastSelectedKit);
                }},
                { label: 'Settings', action: 'submenu', submenu: settingsMenu },
                { label: 'Return to Main Menu', action: () => {
                    this.menu.closeAll();
                    this.app.screenManager.transitionTo('splash');
                }},
            ]
        };

        this.menu.show(mainMenu);
    }

    show() {
        this.container.style.display = 'block';
    }

    hide() {
        this.container.style.display = 'none';
        this.menu.closeAll();
    }

    destroy() {
        this.menuButton.destroy();
        this.menu.destroy();
        this.playerStats.destroy();
        this.hotbar.destroy();
        this.container.innerHTML = '';
    }
}