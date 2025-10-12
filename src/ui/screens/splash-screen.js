import { Screen } from '../screen.js';

export class SplashScreen extends Screen {
    constructor(screenManager) {
        super(screenManager, 'splash-screen');
        
        const newGameBtn = document.getElementById('new-game-btn');
        newGameBtn.addEventListener('click', () => {
            this.screenManager.transitionTo('character-select');
        });
    }
}

