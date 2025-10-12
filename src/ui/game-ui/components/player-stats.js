import { Component } from '../component.js';

export class PlayerStats extends Component {
    constructor(parentElement) {
        super(parentElement);
        this.element = this.createElement('div', 'player-stats-container');
        
        // Health Bar
        this.healthBar = this.createBar('health', 'HP');
        this.element.appendChild(this.healthBar.container);

        // Resource Bar (Mana/Energy/etc.)
        this.resourceBar = this.createBar('resource', 'MP');
        this.element.appendChild(this.resourceBar.container);

        this.parentElement.appendChild(this.element);
    }

    createBar(type, label) {
        const container = this.createElement('div', `stat-bar ${type}-bar`);
        const text = this.createElement('div', 'stat-text', label);
        const fill = this.createElement('div', 'stat-fill');
        container.append(text, fill);
        return { container, text, fill };
    }

    updateHealth(current, max) {
        const percentage = (current / max) * 100;
        this.healthBar.fill.style.width = `${percentage}%`;
        this.healthBar.text.textContent = `HP: ${current} / ${max}`;
    }

    updateResource(current, max) {
        const percentage = (current / max) * 100;
        this.resourceBar.fill.style.width = `${percentage}%`;
        this.resourceBar.text.textContent = `MP: ${current} / ${max}`;
    }
}

