import * as THREE from 'three';

// Helper precision and utilities
const PRECISION = 4;
function round(val, places = PRECISION) {
    const factor = Math.pow(10, places);
    return Math.round(val * factor) / factor;
}
function posToArray(pos) {
    if (!pos) return [0, 0, 0];
    return [round(pos.x), round(pos.y), round(pos.z)];
}
function rotToArray(rot) {
    if (!rot) return [0, 0, 0];
    return [round(rot.x), round(rot.y), round(rot.z)];
}
function isDefaultPosition(pos) {
    return pos.x === 0 && pos.y === 0 && pos.z === 0;
}
function isDefaultRotation(rot) {
    return rot.x === 0 && rot.y === 0 && rot.z === 0;
}
function deepEqual(obj1, obj2) {
    if (obj1 === obj2) return true;
    if (typeof obj1 !== 'object' || obj1 === null || typeof obj2 !== 'object' || obj2 === null) {
        return false;
    }
    const keys1 = Object.keys(obj1);
    const keys2 = Object.keys(obj2);
    if (keys1.length !== keys2.length) return false;
    for (const key of keys1) {
        if (!keys2.includes(key) || !deepEqual(obj1[key], obj2[key])) {
            return false;
        }
    }
    return true;
}

// Main serializeMap exported
export function serializeMap(mapManager) {
    const defs = {};
    const instances = {};
    const groupedObjects = {};

    // Group objects by their assetName
    mapManager.objects.forEach(obj => {
        if (!groupedObjects[obj.assetName]) groupedObjects[obj.assetName] = [];
        groupedObjects[obj.assetName].push(obj);
    });

    for (const assetName in groupedObjects) {
        const group = groupedObjects[assetName];
        if (group.length === 0) continue;

        const firstObj = group[0];
        const def = { type: firstObj.type };

        if (firstObj.object?.serialize) {
            def.data = firstObj.object.serialize();
        }

        const firstComponents = firstObj.components || {};
        const areComponentsUniform = group.every(obj => deepEqual(obj.components || {}, firstComponents));
        if (areComponentsUniform && Object.keys(firstComponents).length > 0) {
            def.components = firstComponents;
        }

        defs[assetName] = def;
        instances[assetName] = group.map(obj => {
            const inst = { id: obj.id };
            if (!isDefaultPosition(obj.position)) inst.pos = posToArray(obj.position);
            if (!isDefaultRotation(obj.rotation)) inst.rot = rotToArray(obj.rotation);
            if (obj.name && obj.name !== obj.assetName) inst.name = obj.name;
            if (obj.obId) inst.obId = obj.obId;

            if (!areComponentsUniform && obj.components && Object.keys(obj.components).length > 0) {
                inst.components = obj.components;
            }

            if (obj.object?.serialize) {
                const instanceData = obj.object.serialize();
                if (!deepEqual(instanceData, def.data)) {
                    inst.data = instanceData;
                }
            }

            return inst;
        });
    }

    return {
        name: mapManager.mapName,
        formatVersion: '2.0',
        metadata: { tags: { ...mapManager.metadata } },
        environment: mapManager.sceneManager.getEnvironmentState(),
        defs,
        instances,
    };
}