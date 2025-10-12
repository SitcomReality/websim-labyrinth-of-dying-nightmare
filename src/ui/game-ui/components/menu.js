import { Component } from '../component.js';

export class Menu extends Component {
    constructor(parentElement, app) {
        super(parentElement);
        this.app = app;
        this.element = this.createElement('div', 'menu-overlay');
        // Default main menu so the overlay always has the core items available
        this.defaultMenu = {
            title: 'Game Menu',
            items: [
                { label: 'Return to Main Menu', action: () => { this.closeAll(); this.app.screenManager.transitionTo('splash'); } },
                { label: 'Restart Game', action: () => { this.closeAll(); this.app.startNewGame(this.app.lastSelectedKit || null); } },
                { label: 'Close (Return to Game)', action: 'close' }
            ]
        };
        this.menuStack = [];
        this.parentElement.appendChild(this.element);
        this.hide();
    }

    show(menuConfig) {
        this.closeAll();
        // Use provided config or fall back to the default core menu
        this.showMenuPanel(menuConfig || this.defaultMenu);
        this.showOverlay();
    }

    showMenuPanel(menuConfig) {
        const menuPanel = this.createElement('div', 'menu-panel');
        
        if(menuConfig.title) {
            const title = this.createElement('h2', 'menu-title', menuConfig.title);
            menuPanel.appendChild(title);
        }

        const itemList = this.createElement('ul', 'menu-item-list');
        menuConfig.items.forEach(item => {
            const li = this.createElement('li');
            const button = this.createElement('button', 'menu-button', item.label);
            
            button.addEventListener('click', () => {
                if (typeof item.action === 'function') {
                    item.action();
                } else if (item.action === 'submenu' && item.submenu) {
                    this.showMenuPanel(item.submenu);
                } else if (item.action === 'back') {
                    this.closeCurrent();
                } else if (item.action === 'close') {
                    this.closeAll();
                }
            });
            
            li.appendChild(button);
            itemList.appendChild(li);
        });
        
        menuPanel.appendChild(itemList);
        this.element.appendChild(menuPanel);
        this.menuStack.push(menuPanel);
    }

    closeCurrent() {
        if (this.menuStack.length > 1) {
            const currentPanel = this.menuStack.pop();
            currentPanel.remove();
        } else {
            this.closeAll();
        }
    }

    closeAll() {
        while(this.menuStack.length > 0) {
            this.menuStack.pop().remove();
        }
        this.hide();
    }

    hide() {
        this.element.style.display = 'none';
        this.element.style.pointerEvents = 'none';
    }

    showOverlay() {
        this.element.style.display = 'flex';
        this.element.style.pointerEvents = 'all';
    }

    destroy() {
        this.closeAll();
        super.destroy();
    }
}