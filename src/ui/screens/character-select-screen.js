import { Screen } from '../screen.js';

export class CharacterSelectScreen extends Screen {
    constructor(screenManager) {
        super(screenManager, 'character-select-screen');

        this.selectedKit = null;
        this.kitCards = document.querySelectorAll('.kit-card');
        this.confirmButton = document.getElementById('confirm-kit-btn');

        this.kitCards.forEach(card => {
            card.addEventListener('click', () => this.selectKit(card.dataset.kit));
        });

        this.confirmButton.addEventListener('click', () => {
            if (this.selectedKit) {
                window.app.startNewGame(this.selectedKit);
            }
        });
    }

    selectKit(kitName) {
        this.selectedKit = kitName;
        this.kitCards.forEach(card => {
            card.classList.toggle('selected', card.dataset.kit === kitName);
        });
        this.confirmButton.disabled = false;
    }

    async show(options) {
        this.selectedKit = null;
        this.kitCards.forEach(card => card.classList.remove('selected'));
        this.confirmButton.disabled = true;
        return super.show(options);
    }
}

