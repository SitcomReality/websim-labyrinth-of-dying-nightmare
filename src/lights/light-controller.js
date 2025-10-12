export class LightController {
    constructor(sceneManager) {
        this.sceneManager = sceneManager;
        this.lights = [];
    }
    
    addLight(lightObject) {
        this.lights.push(lightObject);
        this.sceneManager.scene.add(lightObject.container);
        lightObject.setEditorVisibility(false);
        return lightObject;
    }
    
    removeLight(lightObject) {
        const index = this.lights.indexOf(lightObject);
        if (index > -1) {
            this.lights.splice(index, 1);
            this.sceneManager.scene.remove(lightObject.container);
            lightObject.dispose();
        }
    }
    
    update(deltaTime) {
        this.lights.forEach(light => {
            light.update(deltaTime);
        });
    }
    
    clear() {
        this.lights.forEach(light => {
            this.sceneManager.scene.remove(light.container);
            light.dispose();
        });
        this.lights = [];
    }
}