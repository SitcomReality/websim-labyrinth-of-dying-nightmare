import { Component } from '../component.js';

export class MenuButton extends Component {
    constructor(parentElement, onClick) {
        super(parentElement);
        this.element = this.createElement('button', 'game-menu-button', '☰');
        this.element.addEventListener('click', onClick);
        this.parentElement.appendChild(this.element);
    }
}

