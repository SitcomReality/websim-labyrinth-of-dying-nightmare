import * as THREE from 'three';

/**
 * Utility helpers for the dungeon generator.
 */

export function connectorKey(conn) {
    return `${conn.position.x},${conn.position.y},${conn.position.z}|${conn.rotation.y || 0}`;
}

export function getConnectorListFromPiece(loader, name) {
    const piece = loader.getPiece(name);
    if (!piece) return { entrance: null, exits: [] };
    return loader.getConnectors(piece.data);
}

export function choosePieceByWeight(config, loader, rng) {
    const weights = config.pieceTypeWeights;
    const totalWeight = Object.values(weights).reduce((s, v) => s + v, 0);
    let random = rng.next() * totalWeight;
    for (const type in weights) {
        if (random < weights[type]) {
            const pieceName = getRandomPieceName(loader, type, rng, { mustHaveExit: true });
            if (pieceName) return pieceName;
        }
        random -= weights[type];
    }
    return getRandomPieceName(loader, 'corridor', rng, { mustHaveExit: true });
}

export function getRandomPieceName(loader, type, rng, constraints = {}) {
    let available = loader.getPiecesByType(type) || [];
    if (constraints.mustHaveExit) {
        available = available.filter(name => {
            const pieceData = loader.getPiece(name)?.data;
            if (!pieceData) return false;
            const { exits } = loader.getConnectors(pieceData);
            return exits.length > 0;
        });
    }
    if (available.length === 0) {
        // fallback to corridor
        const fallback = loader.getPiecesByType('corridor') || [];
        if (fallback.length === 0) return null;
        return rng.choice(fallback);
    }
    return rng.choice(available);
}

/**
 * Estimates the center point of a map piece based on the positions of its floor tiles.
 * Assumes floor tiles are 4x4 units (standard size for most floor types) centered at their instance position (x, 0, z).
 * @param {object} pieceData - The raw map data for a piece (mapData content).
 * @returns {THREE.Vector3} The estimated center position relative to piece origin (0, 0, 0).
 */
export function getPieceCenterPosition(pieceData) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    
    let foundFloor = false;

    // Iterate through all asset definitions
    for (const assetName in pieceData.defs) {
        const def = pieceData.defs[assetName];
        
        // Check if the definition has a Navigation component marked as walkable
        if (def.components?.Navigation?.isWalkable) {
            // Found a floor type. Now find its instances.
            const instances = pieceData.instances[assetName] || [];
            
            for (const inst of instances) {
                const pos = inst.pos || [0, 0, 0];
                const x = pos[0];
                const z = pos[2];

                // Standard tile size is 4x4 (from 3D asset convention). 
                // Tile centered at (x, z) spans [x-2, x+2] in X and Z.
                const tileMinX = x - 2;
                const tileMaxX = x + 2;
                const tileMinZ = z - 2;
                const tileMaxZ = z + 2;

                minX = Math.min(minX, tileMinX);
                maxX = Math.max(maxX, tileMaxX);
                minZ = Math.min(minZ, tileMinZ);
                maxZ = Math.max(maxZ, tileMaxZ);
                
                foundFloor = true;
            }
        }
    }

    if (foundFloor) {
        // Center of the bounding box of all floor tiles
        const centerX = (minX + maxX) / 2;
        const centerZ = (minZ + maxZ) / 2;
        // Assume Y=0, as characters generally spawn on the floor plane
        return new THREE.Vector3(centerX, 0, centerZ);
    }
    
    // Fallback if no floor found, assume origin (2, 0, 2) for a standard 4x4 starting piece
    return new THREE.Vector3(2, 0, 2);
}

export function getRandomStartingPiece(loader, rng) {
    const candidates = [
        ...loader.getPiecesByType('room'),
        ...loader.getPiecesByType('deadend')
    ].filter(Boolean);
    if (candidates.length === 0) return null;
    return rng.choice(candidates);
}