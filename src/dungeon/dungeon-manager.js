import { MapPieceLoader } from './map-piece-loader.js';
import { DungeonGenerator } from './dungeon-generator.js';
import { FloorTracker } from './floor-tracker.js';
import { TransitionDetector } from './transition-detector.js';
import * as THREE from 'three';
import * as Utils from './generator-utils.js';

export class DungeonManager {
    constructor(app) {
        this.app = app;
        this.loader = new MapPieceLoader();
        this.generator = null;
        this.currentFloor = 0;
        this.baseSeed = 0;
        
        // Track loaded floors and transitions
        this.floorTracker = new FloorTracker();
        this.transitionDetector = new TransitionDetector();
        
        // Track objects added during each floor generation
        this.objectIdsByFloor = new Map(); // floorNumber -> Set of object IDs
    }

    async initialize() {
        await this.loader.loadAllPieces();
        this.generator = new DungeonGenerator(this.loader);
    }

    async startNewDungeon(seed = Date.now()) {
        this.baseSeed = seed;
        this.currentFloor = 0;
        this.floorTracker.clear();
        this.transitionDetector.clear();
        this.objectIdsByFloor.clear();
        
        const startPosition = await this.generateAndLoadFloor(this.currentFloor);
        return startPosition;
    }

    async generateAndLoadFloor(floorNumber, attachToPosition = null, attachExitYaw = 0) {
        console.log(`Generating floor ${floorNumber}...`);
        
        // Generate level layout
        const levelSeed = this.baseSeed + floorNumber * 1000;
        const pieces = this.generator.generateLevel(levelSeed, floorNumber);
        
        this.floorTracker.registerFloor(floorNumber);
        const addedObjectIds = new Set();

        let startPosition = new THREE.Vector3(0, 0, 0);
        let transitionPieceInfo = null;

        // If attaching to a previous floor's exit, compute alignment so the first piece's entrance matches the stairs exit
        let baseOffset = new THREE.Vector3(0, 0, 0);
        let baseRotation = 0;
        if (attachToPosition && pieces.length > 0) {
            const firstPiece = pieces[0];
            const firstData = this.loader.getPiece(firstPiece.name).data;
            const { entrance: firstEntrance } = this.loader.getConnectors(firstData);
            if (firstEntrance) {
                const entranceLocalPos = new THREE.Vector3(firstEntrance.position.x, firstEntrance.position.y, firstEntrance.position.z);
                const entranceLocalYaw = firstEntrance.rotation.y || 0;
                const requiredEntranceWorldYaw = attachExitYaw + Math.PI;
                baseRotation = requiredEntranceWorldYaw - entranceLocalYaw;
                const rotMat = new THREE.Matrix4().makeRotationY(baseRotation);
                const rotatedEntrance = entranceLocalPos.clone().applyMatrix4(rotMat);
                baseOffset = attachToPosition.clone().sub(rotatedEntrance);
            } else {
                baseOffset = attachToPosition.clone();
                baseRotation = attachExitYaw;
            }
        }

        for (let i = 0; i < pieces.length; i++) {
            const piece = pieces[i];
            const pieceData = this.loader.getPiece(piece.name);
            if (!pieceData) continue;

            // Determine if this is the transition piece (final piece with level-transition tag)
            const isTransition = piece.isFinal && pieceData.typeTags?.includes('level-transition');

            // Combine base offset/rotation with piece offset/rotation
            let finalOffset = piece.offset.clone();
            if (baseRotation !== 0) {
                const rotMatrix = new THREE.Matrix4().makeRotationY(baseRotation);
                finalOffset.applyMatrix4(rotMatrix);
            }
            finalOffset.add(baseOffset);
            const finalRotation = piece.rotation + baseRotation;

            const transformedData = this.transformPieceData(pieceData.data, finalOffset, finalRotation);

            // Track object count before deserializing
            const beforeCount = this.app.mapManager.objects.length;
            
            await this.app.mapManager.deserializeAndAdd(transformedData, this.app.assetManager);

            // Track newly added objects
            const afterCount = this.app.mapManager.objects.length;
            for (let j = beforeCount; j < afterCount; j++) {
                const obj = this.app.mapManager.objects[j];
                addedObjectIds.add(obj.id);
                this.floorTracker.addObjectToFloor(floorNumber, obj.id);
            }

            // Store piece info for tracking
            const pieceInfo = {
                name: piece.name,
                offset: finalOffset,
                rotation: finalRotation,
                isTransition
            };
            this.floorTracker.addPieceToFloor(floorNumber, pieceInfo);

            if (isTransition) {
                transitionPieceInfo = pieceInfo;
                const exitInfo = this.findTransitionExitInfo(pieceData.data, finalOffset, finalRotation);
                this.transitionDetector.registerTransitionZone(floorNumber, exitInfo.position, 8);
                this.floorTracker.setTransitionPiece(floorNumber, {
                    ...pieceInfo,
                    exitPosition: exitInfo.position,
                    exitRotation: finalRotation,
                    exitYaw: exitInfo.yaw
                });
            }

            // Capture starting position from the first piece
            if (i === 0 && !attachToPosition) {
                const center = Utils.getPieceCenterPosition(pieceData.data);
                const rotMatrix = new THREE.Matrix4().makeRotationY(finalRotation);
                center.applyMatrix4(rotMatrix);
                center.add(finalOffset);
                startPosition = center;
            }
        }

        this.objectIdsByFloor.set(floorNumber, addedObjectIds);

        // Rebuild collision after adding new floor
        this.app.collisionManager?.buildFromMap(this.app.mapManager);

        console.log(`Floor ${floorNumber} loaded with ${pieces.length} pieces`);
        return startPosition;
    }

    findTransitionExitInfo(pieceData, offset, rotation) {
        const connectorInstances = pieceData.instances['Connection Point'] || [];
        for (const inst of connectorInstances) {
            const pos = inst.pos || [0, 0, 0];
            const rot = inst.rot || [0, 0, 0];
            const localPos = new THREE.Vector3(pos[0], pos[1], pos[2]);
            const localYaw = rot[1] || 0;
            if (localPos.y < -1) {
                const rotMatrix = new THREE.Matrix4().makeRotationY(rotation);
                const worldPos = localPos.clone().applyMatrix4(rotMatrix).add(offset);
                const worldYaw = rotation + localYaw;
                return { position: worldPos, yaw: worldYaw };
            }
        }
        const fallbackPos = offset.clone().add(new THREE.Vector3(0, -8, 0));
        return { position: fallbackPos, yaw: rotation };
    }

    transformPieceData(data, offset, rotation) {
        const transformed = JSON.parse(JSON.stringify(data));
        const rotationMatrix = new THREE.Matrix4().makeRotationY(rotation);

        for (const assetName in transformed.instances) {
            for (const inst of transformed.instances[assetName]) {
                const instPos = inst.pos ? new THREE.Vector3().fromArray(inst.pos) : new THREE.Vector3();
                const instRot = inst.rot ? new THREE.Euler().fromArray(inst.rot) : new THREE.Euler();

                instPos.applyMatrix4(rotationMatrix);
                instPos.add(offset);
                instRot.y += rotation;

                inst.pos = instPos.toArray();
                inst.rot = [instRot.x, instRot.y, instRot.z];
            }
        }

        return transformed;
    }

    async checkAndGenerateNextFloor(playerPosition) {
        const triggeredFloor = this.transitionDetector.checkPlayerInTransition(playerPosition);
        
        if (triggeredFloor !== null && triggeredFloor === this.currentFloor) {
            console.log(`Player entered transition zone for floor ${triggeredFloor}`);
            
            // Get transition piece info for attachment point
            const transitionInfo = this.floorTracker.getTransitionPiece(triggeredFloor);
            if (!transitionInfo) {
                console.error('No transition piece info found!');
                return;
            }

            // Generate next floor attached to this transition's exit
            const nextFloor = this.currentFloor + 1;
            await this.generateAndLoadFloor(
                nextFloor, 
                transitionInfo.exitPosition,
                transitionInfo.exitYaw
            );

            // Unload previous floor (if it exists) but keep the transition piece from previous floor
            if (this.currentFloor > 0) {
                const previousFloor = this.currentFloor - 1;
                this.unloadFloor(previousFloor, true); // true = keep transition piece
            }

            this.currentFloor = nextFloor;
            
            // Rebuild collision after changes
            this.app.collisionManager?.buildFromMap(this.app.mapManager);
        }
    }

    unloadFloor(floorNumber, keepTransition = false) {
        console.log(`Unloading floor ${floorNumber}...`);
        
        const objectIds = this.objectIdsByFloor.get(floorNumber);
        if (!objectIds) return;

        const transitionInfo = keepTransition ? this.floorTracker.getTransitionPiece(floorNumber) : null;
        const transitionObjectIds = new Set();

        if (keepTransition && transitionInfo) {
            // Find object IDs that belong to the transition piece
            // This is approximate - we'll keep objects near the transition position
            for (const objId of objectIds) {
                const mapObj = this.app.mapManager.getObjectById(objId);
                if (mapObj && mapObj.object) {
                    const objPos = mapObj.position || mapObj.object.position;
                    const distance = objPos.distanceTo(transitionInfo.offset);
                    // If object is close to transition piece center (within ~20 units), keep it
                    if (distance < 20) {
                        transitionObjectIds.add(objId);
                    }
                }
            }
        }

        // Remove objects not in the transition piece
        for (const objId of objectIds) {
            if (transitionObjectIds.has(objId)) continue;
            
            const mapObj = this.app.mapManager.getObjectById(objId);
            if (!mapObj) continue;

            const obj = mapObj.object;
            
            // Remove from appropriate controller
            if (mapObj.type === 'light') {
                this.app.lightController?.removeLight(obj);
            } else if (mapObj.type === 'text') {
                this.app.textController?.removeText(obj);
                this.app.sceneManager.removeObject(obj.container);
                obj.dispose && obj.dispose();
            } else if (mapObj.type === 'shape') {
                this.app.shapeController?.removeShape(obj);
            } else if (mapObj.type === 'connector') {
                this.app.connectorController?.removeConnector(obj);
            } else if (mapObj.type === 'npc') {
                this.app.npcController?.removeNPC(obj);
            } else {
                this.app.sceneManager.removeObject(obj);
            }

            // Remove from map manager's objects array
            const index = this.app.mapManager.objects.indexOf(mapObj);
            if (index > -1) {
                this.app.mapManager.objects.splice(index, 1);
            }
        }

        if (!keepTransition) {
            this.objectIdsByFloor.delete(floorNumber);
            this.floorTracker.unregisterFloor(floorNumber);
        } else {
            // Update the floor's object set to only include transition objects
            this.objectIdsByFloor.set(floorNumber, transitionObjectIds);
        }

        console.log(`Floor ${floorNumber} unloaded`);
    }

    getCurrentFloor() {
        return this.currentFloor;
    }

    getSeed() {
        return this.baseSeed;
    }
}