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

        let startingPieceName;
        if (depth === 0) {
            // First floor can start with a room or deadend.
            startingPieceName = Utils.getRandomStartingPiece(this.loader, rng) || Utils.getRandomPieceName(this.loader, 'corridor', rng);
        } else {
            // Subsequent floors must start with a piece that continues the path.
            // A corridor or junction is best. choosePieceByWeight favors these.
            startingPieceName = Utils.choosePieceByWeight(this.config, this.loader, rng);
        }
        
        if (!startingPieceName) return [];

        let currentPiece = {
            name: startingPieceName,
            offset: new THREE.Vector3(0,0,0),
            rotation: 0,
            usedExitKeys: new Set()
        };
        pieces.push(currentPiece);

        let junctionCountdown = rng.nextInt(this.config.junctionIntervalRange[0], this.config.junctionIntervalRange[1]);
        let corridorsSinceRoom = 0;

        for (let i = 0; i < numPieces; i++) {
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

            const { offset, rotation } = calculatePieceTransform(exitConnector, currentPiece, entranceConnector);
            const newPiece = { name: nextPieceName, offset, rotation, usedExitKeys: new Set(), usedEntranceKey: Utils.connectorKey(entranceConnector) };
            currentPiece.usedExitKeys.add(exitKey);
            pieces.push(newPiece);
            currentPiece = newPiece;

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