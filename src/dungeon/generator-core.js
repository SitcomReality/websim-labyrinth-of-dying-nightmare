import { SeededRandom } from './seeded-random.js';
import { dungeonConfig } from './dungeon-config.js';
import { calculatePieceTransform } from './piece-transform.js';
import * as THREE from 'three';
import * as Utils from './generator-utils.js';
import * as Branching from './generator-branching.js';

export class DungeonGenerator {
    constructor(mapPieceLoader) {
        this.loader = mapPieceLoader;
        this.config = dungeonConfig;
    }

    generateLevel(seed, depth) {
        const rng = new SeededRandom(seed);
        const pieces = [];
        const numPieces = rng.nextInt(this.config.levelSize[0], this.config.levelSize[1]);

        // For depth 0 (first floor), start with a dead-end or room
        // For depth > 0 (subsequent floors), skip the starting piece since stairs serve as the entrance
        let currentPiece;
        
        if (depth === 0) {
            const startingPieceName = Utils.getRandomStartingPiece(this.loader, rng) || Utils.getRandomPieceName(this.loader, 'corridor', rng);
            if (!startingPieceName) return [];

            currentPiece = {
                name: startingPieceName,
                offset: new THREE.Vector3(0,0,0),
                rotation: 0,
                usedExitKeys: new Set()
            };
            pieces.push(currentPiece);
        } else {
            // For subsequent floors, create a virtual starting point at origin
            // This represents where the stairs from the previous floor will connect
            // We'll start building from the first corridor/junction
            currentPiece = null;
        }

        let junctionCountdown = rng.nextInt(this.config.junctionIntervalRange[0], this.config.junctionIntervalRange[1]);
        let corridorsSinceRoom = 0;

        for (let i = 0; i < numPieces; i++) {
            let nextType = null;
            if (junctionCountdown <= 0) nextType = 'junction';
            else if (corridorsSinceRoom >= this.config.roomEveryKCorridors) nextType = 'room';

            const nextPieceName = nextType ? Utils.getRandomPieceName(this.loader, nextType, rng, { mustHaveExit: true }) : Utils.choosePieceByWeight(this.config, this.loader, rng);
            const nextPieceData = this.loader.getPiece(nextPieceName).data;
            const { entrance: entranceConnector } = this.loader.getConnectors(nextPieceData);

            if (!entranceConnector) {
                console.warn(`Skipping piece ${nextPieceName} as it has no entrance.`);
                i--; // retry
                continue;
            }

            if (currentPiece === null) {
                // First piece on a subsequent floor: compute a transform so the new piece's entrance
                // aligns exactly with the stairs exit (treated as a connector at world origin).
                const virtualExit = {
                    id: 'virtual_exit_origin',
                    position: { x: 0, y: 0, z: 0 },
                    rotation: { x: 0, y: 0, z: 0 }
                };
                const { offset, rotation } = calculatePieceTransform(virtualExit, { offset: new THREE.Vector3(0,0,0), rotation: 0 }, entranceConnector);
                // Align the first piece with the stairs facing: apply an extra -90deg rotation so it points forward from the stairs
                const adjustedRotation = rotation - Math.PI / 2;
                const newPiece = {
                    name: nextPieceName,
                    offset,
                    rotation: adjustedRotation,
                    usedExitKeys: new Set(),
                    usedEntranceKey: Utils.connectorKey(entranceConnector)
                };
                pieces.push(newPiece);
                currentPiece = newPiece;
            } else {
                // Normal piece placement: attach to current piece's exit
                const currentPieceData = this.loader.getPiece(currentPiece.name).data;
                const conns = this.loader.getConnectors(currentPieceData);
                let available = [...(conns.exits || [])];
                if (conns.entrance) available.push(conns.entrance);
                available = available.filter(c => {
                    const key = Utils.connectorKey(c);
                    return !(currentPiece.usedExitKeys?.has(key)) && key !== currentPiece.usedEntranceKey;
                });
                if (available.length === 0) {
                    console.warn(`Chain broken: piece ${currentPiece.name} has no available connectors.`);
                    break;
                }
                const exitConnector = rng.choice(available);
                const exitKey = Utils.connectorKey(exitConnector);

                const { offset, rotation } = calculatePieceTransform(exitConnector, currentPiece, entranceConnector);
                const newPiece = { name: nextPieceName, offset, rotation, usedExitKeys: new Set(), usedEntranceKey: Utils.connectorKey(entranceConnector) };
                currentPiece.usedExitKeys.add(exitKey);
                pieces.push(newPiece);
                currentPiece = newPiece;
            }

            const placedTypeTags = this.loader.getPiece(nextPieceName).typeTags || [];
            const placedType = placedTypeTags.includes('junction') ? 'junction' : placedTypeTags.includes('room') ? 'room' : 'corridor';
            if (placedType === 'junction') {
                junctionCountdown = rng.nextInt(this.config.junctionIntervalRange[0], this.config.junctionIntervalRange[1]);
                Branching.attachSideBranch(pieces, this.loader, currentPiece, rng, this.config);
            } else {
                junctionCountdown--;
            }
            corridorsSinceRoom = (placedType === 'corridor') ? (corridorsSinceRoom + 1) : 0;

            if (rng.next() < this.config.loopProbability) {
                const prior = rng.choice(pieces.slice(0, Math.max(1, pieces.length - 2)));
                Branching.attachSideBranch(pieces, this.loader, prior, rng, this.config);
            }
        }

        Branching.attachFinalPiece(pieces, this.loader, currentPiece, rng, this.config.levelTransitionPiece);
        Branching.capUnusedExits(pieces, this.loader, rng);

        return pieces;
    }
}