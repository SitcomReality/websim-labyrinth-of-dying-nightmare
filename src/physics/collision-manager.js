export class CollisionManager {
    constructor(cellSize = 0.5) {
        this.cellSize = cellSize;
        this.origin = { x: 0, z: 0 };
        this.cols = 0;
        this.rows = 0;
        this.grid = []; // each cell: { walk: boolean, y: number|null }
    }

    buildFromMap(mapManager) {
        // Find bounds from walkable floor instances
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        const floorTiles = [];
        for (const obj of mapManager.objects) {
            const comps = obj.components || {};
            if (comps.Navigation?.isWalkable) {
                const pos = obj.position;
                const y = pos.y || 0;
                // assume 4x4 footprint centered on (x,z)
                const x0 = pos.x - 2, x1 = pos.x + 2;
                const z0 = pos.z - 2, z1 = pos.z + 2;
                floorTiles.push({ x0, x1, z0, z1, y });
                minX = Math.min(minX, x0);
                maxX = Math.max(maxX, x1);
                minZ = Math.min(minZ, z0);
                maxZ = Math.max(maxZ, z1);
            }
        }
        if (!isFinite(minX)) {
            this.cols = this.rows = 0; this.grid = [];
            return;
        }
        // Pad bounds by one cell
        minX -= this.cellSize; maxX += this.cellSize;
        minZ -= this.cellSize; maxZ += this.cellSize;

        this.origin.x = minX;
        this.origin.z = minZ;
        this.cols = Math.ceil((maxX - minX) / this.cellSize);
        this.rows = Math.ceil((maxZ - minZ) / this.cellSize);
        this.grid = new Array(this.cols * this.rows).fill(0).map(() => ({ walk: false, y: null }));

        // Rasterize floors
        for (const t of floorTiles) {
            const c0 = this.worldToGridIdx(t.x0, t.z0);
            const c1 = this.worldToGridIdx(t.x1, t.z1);
            const ix0 = Math.max(0, Math.min(this.cols - 1, c0.ix));
            const iz0 = Math.max(0, Math.min(this.rows - 1, c0.iz));
            const ix1 = Math.max(0, Math.min(this.cols - 1, c1.ix));
            const iz1 = Math.max(0, Math.min(this.rows - 1, c1.iz));
            for (let iz = iz0; iz <= iz1; iz++) {
                for (let ix = ix0; ix <= ix1; ix++) {
                    const cell = this.grid[iz * this.cols + ix];
                    cell.walk = true;
                    cell.y = cell.y == null ? t.y : Math.max(cell.y, t.y);
                }
            }
        }
        // Add ramps for stairs: mark as walkable with interpolated heights
        const stairs = mapManager.objects.filter(o => o.assetName && o.assetName.startsWith('stairs'));
        for (const s of stairs) {
            const center = s.position;
            const yaw = s.rotation?.y || 0;
            const dir = new THREE.Vector2(Math.sin(yaw), Math.cos(yaw)); // X,Z forward
            const perp = new THREE.Vector2(-dir.y, dir.x);

            // Approximate footprint and endpoints (length ~8, width ~4)
            const halfLen = 4; const halfWid = 2;
            const topPos = { x: center.x - dir.x * halfLen, z: center.z - dir.y * halfLen };
            const botPos = { x: center.x + dir.x * halfLen, z: center.z + dir.y * halfLen };

            // Estimate heights from nearby floor cells; fallback to object Y
            const sampleHeight = (p) => {
                const h = this.getHeightAt(p.x, p.z);
                return h != null ? h : (center.y || 0);
            };
            const topY = sampleHeight(topPos);
            const botY = sampleHeight(botPos);

            // Sample along the ramp and fill grid cells
            const stepsLen = Math.ceil((halfLen * 2) / this.cellSize);
            const stepsWid = Math.ceil((halfWid * 2) / this.cellSize);
            for (let i = 0; i <= stepsLen; i++) {
                const t = i / stepsLen;
                const px = center.x + dir.x * ((t - 0.5) * 2 * halfLen);
                const pz = center.z + dir.y * ((t - 0.5) * 2 * halfLen);
                const y = topY + (botY - topY) * t;
                for (let j = -stepsWid; j <= stepsWid; j++) {
                    const ox = px + perp.x * (j * this.cellSize * 0.5);
                    const oz = pz + perp.y * (j * this.cellSize * 0.5);
                    const c = this.getCell(ox, oz);
                    if (c) { c.walk = true; c.y = y; }
                }
            }
        }
    }

    worldToGridIdx(x, z) {
        const ix = Math.floor((x - this.origin.x) / this.cellSize);
        const iz = Math.floor((z - this.origin.z) / this.cellSize);
        return { ix, iz };
    }

    getCell(x, z) {
        const { ix, iz } = this.worldToGridIdx(x, z);
        if (ix < 0 || iz < 0 || ix >= this.cols || iz >= this.rows) return null;
        return this.grid[iz * this.cols + ix];
    }

    isWalkable(x, z) {
        const c = this.getCell(x, z);
        return !!(c && c.walk);
    }

    getHeightAt(x, z) {
        const c = this.getCell(x, z);
        return c ? c.y : null;
    }
}