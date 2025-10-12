import { LoadingManager } from './core/loading-manager.js';
import { App } from './core/app.js';

const loadingManager = new LoadingManager();

async function main() {
    const app = new App(loadingManager);
    await app.initialize();
    window.app = app;
    // Hide loading screen after initialization, splash screen will take over.
    loadingManager.hide();
    app.screenManager.transitionTo('splash');
}

main();