/**
 * Tracks which map objects belong to which floor level.
 */
export class FloorTracker {
    constructor() {
        this.floors = new Map(); // floorNumber -> { pieces: [], objectIds: Set() }
        this.transitionPieces = new Map(); // floorNumber -> transition piece info
        this.objectToFloor = new Map(); // objectId -> floorNumber
    }

    registerFloor(floorNumber) {
        if (!this.floors.has(floorNumber)) {
            this.floors.set(floorNumber, { pieces: [], objectIds: new Set() });
        }
    }

    addPieceToFloor(floorNumber, pieceInfo) {
        this.registerFloor(floorNumber);
        const floor = this.floors.get(floorNumber);
        floor.pieces.push(pieceInfo);
    }

    addObjectToFloor(floorNumber, objectId) {
        this.registerFloor(floorNumber);
        const floor = this.floors.get(floorNumber);
        floor.objectIds.add(objectId);
        this.objectToFloor.set(objectId, floorNumber);
    }

    setTransitionPiece(floorNumber, pieceInfo) {
        this.transitionPieces.set(floorNumber, pieceInfo);
    }

    getFloorObjects(floorNumber) {
        const floor = this.floors.get(floorNumber);
        return floor ? Array.from(floor.objectIds) : [];
    }

    getTransitionPiece(floorNumber) {
        return this.transitionPieces.get(floorNumber);
    }

    hasFloor(floorNumber) {
        return this.floors.has(floorNumber);
    }

    unregisterFloor(floorNumber) {
        const floor = this.floors.get(floorNumber);
        if (floor) {
            // Remove object-to-floor mappings
            for (const objId of floor.objectIds) {
                this.objectToFloor.delete(objId);
            }
        }
        this.floors.delete(floorNumber);
    }

    clear() {
        this.floors.clear();
        this.transitionPieces.clear();
        this.objectToFloor.clear();
    }
}