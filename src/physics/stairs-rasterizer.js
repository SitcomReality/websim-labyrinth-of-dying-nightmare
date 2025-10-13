import * as THREE from 'three';

export function rasterizeStairsRamps(collision, mapManager) {
  const stairs = mapManager.objects.filter(o => o.type === 'model' && /^stairs/i.test(o.assetName || ''));
  if (!stairs.length || !collision.grid?.length) return;

  const cs = collision.cellSize, origin = collision.origin, cols = collision.cols, rows = collision.rows;
  const cellCenter = (ix, iz) => ({ x: origin.x + (ix + 0.5) * cs, z: origin.z + (iz + 0.5) * cs });
  const sampleTopFloor = (x, z, r = 1) => {
    const { ix, iz } = collision.worldToGridIdx(x, z);
    let best = null;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const xix = ix + dx, ziz = iz + dz;
      if (xix < 0 || ziz < 0 || xix >= cols || ziz >= rows) continue;
      const c = collision.grid[ziz * cols + xix];
      if (c && c.walk && c.y != null) best = best == null ? c.y : Math.max(best, c.y);
    }
    return best;
  };

  stairs.forEach(o => {
    const pos = o.position; const ry = (o.rotation?.y) || 0;
    const dir = { x: Math.sin(ry), z: Math.cos(ry) }; const perp = { x: -dir.z, z: dir.x };
    const halfW = 2.0, halfL = 4.0; // approx footprint: 4 wide, 8 long
    const topH = sampleTopFloor(pos.x + dir.x * halfL, pos.z + dir.z * halfL, 2);
    const botH = sampleTopFloor(pos.x - dir.x * halfL, pos.z - dir.z * halfL, 2);
    if (topH == null || botH == null) return;

    const minX = pos.x - (Math.abs(perp.x) * halfW + Math.abs(dir.x) * halfL);
    const maxX = pos.x + (Math.abs(perp.x) * halfW + Math.abs(dir.x) * halfL);
    const minZ = pos.z - (Math.abs(perp.z) * halfW + Math.abs(dir.z) * halfL);
    const maxZ = pos.z + (Math.abs(perp.z) * halfW + Math.abs(dir.z) * halfL);
    const i0 = collision.worldToGridIdx(minX, minZ), i1 = collision.worldToGridIdx(maxX, maxZ);

    const ix0 = Math.max(0, Math.min(cols - 1, i0.ix)), ix1 = Math.max(0, Math.min(cols - 1, i1.ix));
    const iz0 = Math.max(0, Math.min(rows - 1, i0.iz)), iz1 = Math.max(0, Math.min(rows - 1, i1.iz));

    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const p = cellCenter(ix, iz); const dx = p.x - pos.x, dz = p.z - pos.z;
        const along = dx * dir.x + dz * dir.z; const across = dx * perp.x + dz * perp.z;
        if (Math.abs(along) <= halfL + cs * 0.5 && Math.abs(across) <= halfW + cs * 0.5) {
          const t = (along + halfL) / (2 * halfL); const y = botH + (topH - botH) * t;
          const cell = collision.grid[iz * cols + ix];
          cell.walk = true;
          cell.y = cell.y == null ? y : Math.max(cell.y, y);
        }
      }
    }
  });
}