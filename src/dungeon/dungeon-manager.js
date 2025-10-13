import { MapPieceLoader } from './map-piece-loader.js';
import { DungeonGenerator } from './dungeon-generator.js';
import * as THREE from 'three';
import * as Utils from './generator-utils.js';

export class DungeonManager {
    constructor(app) {
        this.app = app;
        this.loader = new MapPieceLoader();
        this.generator = null;
        this.currentLevel = 0;
        this.baseSeed = 0;
        this.currentPieces = [];
    }

    async initialize() {
        await this.loader.loadAllPieces();
        this.generator = new DungeonGenerator(this.loader);
    }

    async startNewDungeon(seed = Date.now()) {
        this.baseSeed = seed;
        this.currentLevel = 0;
        const startPosition = await this.generateAndLoadLevel(this.currentLevel);
        return startPosition;
    }

    async generateAndLoadLevel(depth) {
        // Clear current map
        this.app.mapManager.clear();

        // Generate level layout
        const levelSeed = this.baseSeed + depth * 1000;
        const pieces = this.generator.generateLevel(levelSeed, depth);
        this.currentPieces = pieces;

        console.log(`Generated level ${depth} with ${pieces.length} pieces`);

        let startPosition = new THREE.Vector3(0, 0, 0); // Default fallback

        // Load and place each piece
        for (const piece of pieces) {
            const pieceData = this.loader.getPiece(piece.name);
            if (!pieceData) continue;

            // Clone and transform the piece data
            const transformedData = this.transformPieceData(pieceData.data, piece.offset, piece.rotation);

            // Deserialize and add to map
            await this.app.mapManager.deserializeAndAdd(transformedData, this.app.assetManager);

            // Capture starting position from the very first piece (which has offset 0,0,0 and rotation 0)
            if (piece === pieces[0]) {
                const center = Utils.getPieceCenterPosition(pieceData.data);
                // Since piece[0] has offset (0, 0, 0) and rotation 0, center is already world position
                startPosition = center;
            }
        }

        // After map objects are in the scene, (re)build collision in App
        await this.app.collisionManager?.buildFromMap(this.app.mapManager);

        console.log(`Loaded level ${depth}`);
        return startPosition;
    }

    transformPieceData(data, offset, rotation) {
        const transformed = JSON.parse(JSON.stringify(data)); // Deep clone

        const rotationMatrix = new THREE.Matrix4().makeRotationY(rotation);
        const position = new THREE.Vector3();
        const quaternion = new THREE.Quaternion().setFromRotationMatrix(rotationMatrix);
        const euler = new THREE.Euler().setFromQuaternion(quaternion, 'YXZ');

        // Transform all instances
        for (const assetName in transformed.instances) {
            for (const inst of transformed.instances[assetName]) {
                const instPos = inst.pos ? new THREE.Vector3().fromArray(inst.pos) : new THREE.Vector3();
                const instRot = inst.rot ? new THREE.Euler().fromArray(inst.rot) : new THREE.Euler();

                // 1. Apply piece rotation to instance position
                instPos.applyMatrix4(rotationMatrix);
                
                // 2. Add piece offset
                instPos.add(offset);
                
                // 3. Apply piece rotation to instance rotation
                instRot.y += rotation;

                inst.pos = instPos.toArray();
                inst.rot = [instRot.x, instRot.y, instRot.z];
            }
        }

        return transformed;
    }

    async descendToNextLevel() {
        this.currentLevel++;
        return await this.generateAndLoadLevel(this.currentLevel);
    }

    getCurrentLevel() {
        return this.currentLevel;
    }

    getSeed() {
        return this.baseSeed;
    }
}