import * as THREE from 'three';

export class CollisionManager {
    constructor(scene, cellSize = 0.5) {
        this.scene = scene;
        this.raycaster = new THREE.Raycaster();
        this.collidableObjects = [];
        this.PROBE_EPSILON = 0.1; // Distance to probe neighbouring locations for floor detection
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

    _internalRaycastForGroundHeight(x, z) {
        const rayOrigin = new THREE.Vector3(x, 50, z); // Start ray high up
        const rayDirection = new THREE.Vector3(0, -1, 0);
        this.raycaster.set(rayOrigin, rayDirection);
        this.raycaster.far = 100; // Fixed distance for now

        const intersects = this.raycaster.intersectObjects(this.collidableObjects, true);

        if (intersects.length > 0) {
            // Prefer upward-facing surfaces (floor-like), but fall back to the highest intersection
            let bestUpwardY = -Infinity;
            let overallHighestY = -Infinity;
            for (const intersect of intersects) {
                const iy = intersect.point.y;
                overallHighestY = Math.max(overallHighestY, iy);
                // Prefer faces that are strongly upward-facing (floors). Use a threshold so steep stairs/ramps still count.
                if (intersect.face && intersect.face.normal && intersect.face.normal.y > 0.7) {
                    bestUpwardY = Math.max(bestUpwardY, iy);
                }
            }
            // If we found an upward-facing surface, use its highest Y; otherwise fall back to the highest intersection.
            return bestUpwardY > -Infinity ? bestUpwardY : overallHighestY;
        }

        return null;
    }

    getGroundHeight(x, z) {
        // 1. First try the center point
        let height = this._internalRaycastForGroundHeight(x, z);

        if (height !== null) {
            return height;
        }

        // 2. If null (gap detected), probe surrounding points to handle seams/small gaps.
        const E = this.PROBE_EPSILON;
        
        // Sample 8 surrounding points slightly offset from the center
        const probes = [
            this._internalRaycastForGroundHeight(x + E, z),
            this._internalRaycastForGroundHeight(x - E, z),
            this._internalRaycastForGroundHeight(x, z + E),
            this._internalRaycastForGroundHeight(x, z - E),
            this._internalRaycastForGroundHeight(x + E, z + E),
            this._internalRaycastForGroundHeight(x - E, z - E),
            this._internalRaycastForGroundHeight(x + E, z - E),
            this._internalRaycastForGroundHeight(x - E, z + E),
        ].filter(h => h !== null);

        if (probes.length > 0) {
            // If nearby ground is found, return the highest Y position among the probes.
            return Math.max(...probes);
        }

        return null;
    }

    isWalkable(x, z) {
        // Check if ground exists, using the probing method if necessary.
        return this.getGroundHeight(x, z) !== null;
    }

    getHeightAt(x, z) {
        // This is the primary method for the character controller.
        return this.getGroundHeight(x, z);
    }
}