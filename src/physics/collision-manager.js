import * as THREE from 'three';

export class CollisionManager {
    constructor(scene, cellSize = 0.5) {
        this.scene = scene;
        this.raycaster = new THREE.Raycaster();
        this.collidableObjects = [];
    }

    buildFromMap(mapManager) {
        this.collidableObjects = [];
        for (const obj of mapManager.objects) {
            // New system: check for a 'collidable' component flag
            if (obj.components?.collidable) {
                // We need to add the actual mesh, not the MapObject wrapper
                if (obj.object?.isObject3D) {
                    this.collidableObjects.push(obj.object);
                }
            }
        }
    }

    getGroundHeight(x, z, checkDistance = 100) {
        const rayOrigin = new THREE.Vector3(x, 50, z); // Start ray high up
        const rayDirection = new THREE.Vector3(0, -1, 0);
        this.raycaster.set(rayOrigin, rayDirection);

        const intersects = this.raycaster.intersectObjects(this.collidableObjects, true);

        if (intersects.length > 0) {
            // Find the highest intersection point, in case there are overlapping meshes
            let highestPoint = -Infinity;
            for (const intersect of intersects) {
                // Check that the normal is pointing mostly upwards (it's a floor, not a ceiling)
                if (intersect.face.normal.y > 0.7) {
                    highestPoint = Math.max(highestPoint, intersect.point.y);
                }
            }
            return highestPoint > -Infinity ? highestPoint : null;
        }

        return null;
    }

    isWalkable(x, z) {
        // With raycasting, if we find ground, it's walkable.
        // This simplifies logic significantly.
        return this.getGroundHeight(x, z) !== null;
    }

    getHeightAt(x, z) {
        // This is the new primary method for the character controller.
        return this.getGroundHeight(x, z);
    }
}