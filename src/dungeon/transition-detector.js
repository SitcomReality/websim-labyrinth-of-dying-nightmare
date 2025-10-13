import * as THREE from 'three';

/**
 * Detects when the player enters level transition zones (shops).
 */
export class TransitionDetector {
    constructor() {
        this.transitionZones = new Map(); // floorNumber -> { position, radius }
        this.triggeredFloors = new Set(); // Track which transitions have been triggered
    }

    registerTransitionZone(floorNumber, position, radius = 8) {
        this.transitionZones.set(floorNumber, { position, radius });
    }

    checkPlayerInTransition(playerPosition) {
        for (const [floorNumber, zone] of this.transitionZones.entries()) {
            if (this.triggeredFloors.has(floorNumber)) continue;
            
            const distance = playerPosition.distanceTo(zone.position);
            if (distance < zone.radius) {
                this.triggeredFloors.add(floorNumber);
                return floorNumber;
            }
        }
        return null;
    }

    clear() {
        this.transitionZones.clear();
        this.triggeredFloors.clear();
    }
}

