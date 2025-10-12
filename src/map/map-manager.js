import { serializeMap, deserializeMap } from './map-serializer.js';

export class MapManager {
    constructor(sceneManager) {
        this.sceneManager = sceneManager;
        this.objects = [];
        this.mapName = 'Untitled Map';
        this.isDirty = false;
        this.metadata = { typeTags: [], themeTags: [], gameplayTags: [] };
    }

    addObjectDirect(mapObject) {
        this.objects.push(mapObject);
        if (mapObject.type === 'light') {
            window.app?.lightController?.addLight(mapObject.object); 
        } else if (mapObject.type === 'text') {
            window.app?.textController?.addText(mapObject.object);
        } else if (mapObject.type === 'shape') {
            window.app?.shapeController?.addShape(mapObject.object);
        } else if (mapObject.type === 'connector') {
            window.app?.connectorController?.addConnector(mapObject.object);
        } else if (mapObject.type === 'npc') {
            window.app?.npcController?.addNPC(mapObject.object);
        } else {
            this.sceneManager.addObject(mapObject.object);
        }
        this.isDirty = true;
        window.dispatchEvent(new CustomEvent('mapObjectsChanged'));
    }

    getObjectById(id) {
        return this.objects.find(o => o.id === id);
    }

    clear() {
        this.objects.forEach(obj => {
            if (obj.type === 'light') {
                window.app?.lightController?.removeLight(obj.object);
            } else if (obj.type === 'text') {
                this.sceneManager.removeObject(obj.object.container);
                obj.object.dispose && obj.object.dispose();
            } else if (obj.type === 'shape') {
                this.sceneManager.removeObject(obj.object.container);
                obj.object.dispose && obj.object.dispose();
            } else if (obj.type === 'connector') {
                this.sceneManager.removeObject(obj.object.container);
                obj.object.dispose && obj.object.dispose();
            } else if (obj.type === 'npc') {
                this.sceneManager.removeObject(obj.object.container);
                obj.object.dispose && obj.object.dispose();
            } else {
                this.sceneManager.removeObject(obj.object);
            }
        });
        
        this.objects = [];
        this.isDirty = false;
        this.metadata = { typeTags: [], themeTags: [], gameplayTags: [] };
        window.dispatchEvent(new CustomEvent('mapObjectsChanged'));
    }

    generateId() {
        return `obj_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    async deserialize(data, assetManager) {
        this.clear();
        this.mapName = data.name;
        await deserializeMap(data, this, assetManager);
        this.isDirty = false;
        window.dispatchEvent(new CustomEvent('mapObjectsChanged'));
    }

    async deserializeAndAdd(data, assetManager) {
        await deserializeMap(data, this, assetManager);
        this.isDirty = true;
        window.dispatchEvent(new CustomEvent('mapObjectsChanged'));
    }
}