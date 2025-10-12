export class MapPieceLoader {
    constructor() {
        this.pieces = new Map();
        this.piecesByType = new Map();
    }

    async loadAllPieces() {
        const mapFiles = [
            'corridor1a',
            'corridor2a',
            'deadend1a',
            'junctionA',
            'room2x2a',
            'stairsDownShopA'
        ];

        for (const name of mapFiles) {
            try {
                const resp = await fetch(`/map/${name}.json`, { cache: 'no-store' });
                const json = await resp.json();
                const data = json.mapData || json;
                
                const typeTags = data.metadata?.tags?.typeTags || [];
                
                this.pieces.set(name, {
                    name,
                    data,
                    typeTags,
                });

                // Categorize by type
                for (const tag of typeTags) {
                    if (!this.piecesByType.has(tag)) {
                        this.piecesByType.set(tag, []);
                    }
                    this.piecesByType.get(tag).push(name);
                }
            } catch (e) {
                console.error(`Failed to load map piece: ${name}`, e);
            }
        }
    }

    getPiece(name) {
        return this.pieces.get(name);
    }

    getPiecesByType(type) {
        return this.piecesByType.get(type) || [];
    }

    /**
     * Extracts and parses connector data from a piece's map data.
     * Standardizes connector IDs to 'entrance' or 'exit'.
     * @param {object} pieceData - The raw map data for a piece.
     * @returns {object} An object containing 'entrance' and 'exits' arrays.
     */
    getConnectors(pieceData) {
        const connectors = { entrance: null, exits: [] };
        const instances = pieceData.instances['Connection Point'] || [];
        
        for (const inst of instances) {
            const pos = inst.pos || [0, 0, 0];
            const rot = inst.rot || [0, 0, 0];
            const obId = inst.obId || (pos[0] === 0 ? 'entrance' : 'exit');

            const connector = {
                id: obId,
                position: { x: pos[0], y: pos[1], z: pos[2] },
                rotation: { x: rot[0], y: rot[1], z: rot[2] }
            };

            if (obId === 'entrance') {
                connectors.entrance = connector;
            } else {
                connectors.exits.push(connector);
            }
        }
        
        return connectors;
    }
}