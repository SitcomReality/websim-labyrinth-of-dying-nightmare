import * as THREE from 'three';
import { AnimationSystem } from './character-animation-manager.js';

export class PlayerCharacter {
    constructor(kit, assetManager, sceneManager) {
        this.kit = kit || 'Knight'; // Default to Knight if no kit is provided
        this.assetManager = assetManager;
        this.sceneManager = sceneManager;

        this.model = new THREE.Group();
        this.model.name = 'PlayerCharacter';
        this.animationManager = null;
    }

    async load() {
        // Map kit name to asset name. Asset manager uses spaces.
        const assetName = this.kit;
        // Asset Manager now returns a cloned Object3D which might have an 'animations' property
        const characterModel = this.assetManager.cloneAsset(assetName);

        if (!characterModel || !characterModel.isObject3D) {
            console.error(`Character model for "${assetName}" not found!`);
            // Load a fallback placeholder
            const geometry = new THREE.CapsuleGeometry(0.4, 1.0);
            const material = new THREE.MeshStandardMaterial({ color: 0xcccccc });
            const placeholder = new THREE.Mesh(geometry, material);
            placeholder.position.y = 0.9;
            this.model.add(placeholder);
        } else {

            // Initialize Animation System
            if (characterModel.animations && characterModel.animations.length > 0) {
                 this.animationManager = new AnimationSystem();
                 // Pass the animation clips and the root model for the mixer
                 this.animationManager.initialize({animations: characterModel.animations}, characterModel);
            }

            // Scale and position the model appropriately
            characterModel.scale.set(0.8, 0.8, 0.8);

            // Ensure model has zero rotation
            characterModel.rotation.set(0, 0, 0);

            // Position at ground level (Y=0 should be at the character's feet)
            characterModel.position.set(0, 0, 0);

            characterModel.traverse((node) => {
                if (node.isMesh) {
                    node.castShadow = true;
                    node.receiveShadow = true;
                }
            });

            this.model.add(characterModel);
        }

        this.sceneManager.addObject(this.model);
    }

    update(deltaTime, controller) {
        if (this.animationManager) {
            // 1. Update state based on physics controller
            this.animationManager.updateFromController(controller);
            // 2. Advance the animation mixer
            this.animationManager.update(deltaTime);
        }
    }

    dispose() {
        if (this.model) {
            this.sceneManager.removeObject(this.model);
        }
        if (this.animationManager && this.animationManager.mixer) {
             this.animationManager.mixer.stopAllAction();
        }
        this.animationManager = null;
        this.model = null;
    }
}