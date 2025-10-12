import { GLTFLoader } from 'gltf-loader';
import * as THREE from 'three';
import { LIGHT_ASSETS, isLightAsset, getLightConfig } from '../lights/light-assets.js';
import { TEXT_ASSETS, isTextAsset, getTextConfig } from '../text/text-assets.js';
import { SHAPE_ASSETS, isShapeAsset, getShapeConfig } from '../shapes/shape-assets.js';
import { CONNECTOR_ASSETS, isConnectorAsset, getConnectorConfig } from '../connectors/connector-assets.js';
import { NPC_ASSETS, getNpcConfig } from '../npc/npc-assets.js';
import { categoryHierarchy, categorizeFilename } from './asset-categories.js';
import { discoverAssetPaths, getFilenameFromPath, mapFilenameToDisplayName } from './asset-loader.js';
import * as SkeletonUtils from 'skeleton-utils';

const CHARACTER_REPO_URL = 'https://dungcharepo.on.websim.com/';

export class AssetManager {
    constructor(sceneManager, loadingManager) {
        this.sceneManager = sceneManager;
        this.loadingManager = loadingManager;
        this.loader = new GLTFLoader();
        this.assets = new Map();
        this.categories = new Map();
    }

    async loadAssets() {
        const assetPaths = await discoverAssetPaths();
        this.loadingManager.setTotalItems(assetPaths.length);
        this.loadingManager.updateStatus('Loading assets...');
        
        let loaded = 0;
        
        // Load all assets in parallel instead of sequentially
        const loadPromises = assetPaths.map(async (path) => {
            try {
                const isCharacterModel = path.startsWith(CHARACTER_REPO_URL);
                
                const gltf = await this.loader.loadAsync(path);
                const filename = this.getAssetFilename(path);
                const name = this.getAssetName(filename);
                const category = this.getAssetCategory(filename);
                
                this.assets.set(name, {
                    path,
                    model: gltf.scene,
                    animations: isCharacterModel ? gltf.animations : undefined, // Store animations explicitly only for characters
                    isCharacter: isCharacterModel, // Flag characters for special cloning
                    category
                });
                
                if (!this.categories.has(category)) {
                    this.categories.set(category, []);
                }
                this.categories.get(category).push(name);
                
                loaded++;
                this.loadingManager.updateProgress(loaded, assetPaths.length);
                this.loadingManager.updateStatus(`Loading assets... (${loaded}/${assetPaths.length})`);
            } catch (error) {
                console.error(`Failed to load asset: ${path}`, error);
                loaded++;
                this.loadingManager.updateProgress(loaded, assetPaths.length);
            }
        });
        
        await Promise.all(loadPromises);
        
        // Add light assets
        this.addLightAssets();
        
        // Add text assets
        this.addTextAssets();

        // Add shape assets
        this.addShapeAssets();
        
        // Add connector assets
        this.addConnectorAssets();
        
        this.addNpcAssets();
        
        this.loadingManager.updateStatus('Initializing...');
    }
    
    addTextAssets() {
        // Ensure special subcategory exists
        const lightsCat = 'Special Assets / Lights';
        const shapesCat = 'Special Assets / Shapes';
        if (!this.categories.has(shapesCat)) this.categories.set(shapesCat, []);

        // Add text assets into Shapes
        Object.keys(TEXT_ASSETS).forEach(name => {
            this.assets.set(name, {
                type: 'text',
                config: TEXT_ASSETS[name],
                category: shapesCat
            });
            this.categories.get(shapesCat).push(name);
        });
    }

    addShapeAssets() {
        const shapesCat = 'Special Assets / Shapes';
        if (!this.categories.has(shapesCat)) this.categories.set(shapesCat, []);

        Object.keys(SHAPE_ASSETS).forEach(name => {
            this.assets.set(name, {
                type: 'shape',
                config: SHAPE_ASSETS[name],
                category: shapesCat
            });
            this.categories.get(shapesCat).push(name);
        });
    }

    addConnectorAssets() {
        const connectorsCat = 'Special Assets / Connectors';
        if (!this.categories.has(connectorsCat)) this.categories.set(connectorsCat, []);

        Object.keys(CONNECTOR_ASSETS).forEach(name => {
            this.assets.set(name, {
                type: 'connector',
                config: CONNECTOR_ASSETS[name],
                category: connectorsCat
            });
            this.categories.get(connectorsCat).push(name);
        });
    }

    addNpcAssets() {
        const npcsCat = 'Special Assets / NPCs';
        if (!this.categories.has(npcsCat)) this.categories.set(npcsCat, []);

        Object.keys(NPC_ASSETS).forEach(name => {
            this.assets.set(name, {
                type: 'npc',
                config: NPC_ASSETS[name],
                category: npcsCat
            });
            this.categories.get(npcsCat).push(name);
        });
    }

    addLightAssets() {
        // Put lights under Special Assets / Lights
        const lightsCat = 'Special Assets / Lights';
        if (!this.categories.has(lightsCat)) this.categories.set(lightsCat, []);

        Object.keys(LIGHT_ASSETS).forEach(name => {
            this.assets.set(name, {
                type: 'light',
                config: LIGHT_ASSETS[name],
                category: lightsCat
            });
            this.categories.get(lightsCat).push(name);
        });
    }

    getAssetFilename(path) {
        // delegate to loader util
        return getFilenameFromPath(path);
    }

    getAssetName(filename) {
        return mapFilenameToDisplayName(filename);
    }

    getAssetCategory(filename) {
        return categorizeFilename(filename);
    }

    cloneAsset(name) {
        const asset = this.assets.get(name);
        if (!asset) return null;
        
        // Handle light assets
        if (asset.type === 'light') {
            return { type: 'light', config: getLightConfig(name), name };
        }
        
        // Handle text assets
        if (asset.type === 'text') {
            return { type: 'text', config: getTextConfig(name), name };
        }
        
        // Handle shape assets
        if (asset.type === 'shape') {
            return { type: 'shape', config: getShapeConfig(name), name };
        }
        
        // Handle connector assets
        if (asset.type === 'connector') {
            return { type: 'connector', config: getConnectorConfig(name), name };
        }
        
        if (asset.type === 'npc') {
            return { type: 'npc', config: getNpcConfig(name), name };
        }
        
        let clone;
        if (asset.isCharacter) {
            // Use SkeletonUtils.clone for animated characters to ensure correct skeleton/bone binding.
            clone = SkeletonUtils.clone(asset.model);
        } else {
            clone = asset.model.clone();
        }
        
        if (asset.isCharacter && asset.animations) {
            // Attach animations data to the cloned object, needed for AnimationMixer initialization
            clone.animations = asset.animations;
        }
        
        clone.traverse((node) => {
            if (node.isMesh) {
                node.castShadow = true;
                node.receiveShadow = true;
            }
        });
        
        return clone;
    }

    getAllAssets() {
        return Array.from(this.assets.keys()).sort();
    }

    getAssetsByCategory(category) {
        return this.categories.get(category) || [];
    }

    getAllCategories() {
        return Array.from(this.categories.keys()).sort();
    }
    
    // Backwards-compatible API: some code expects discoverAssets()
    async discoverAssets() {
        // Ensure we only run once if called multiple times
        if (this._discovered) return;
        await this.loadAssets();
        this._discovered = true;
    }
}