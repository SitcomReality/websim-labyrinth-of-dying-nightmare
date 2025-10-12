import { connectorKey } from './generator-utils.js';
import { calculatePieceTransform } from './piece-transform.js';
import * as THREE from 'three';

/**
 * Branching and capping helpers separated from core generation logic.
 */

export function attachSideBranch(pieces, loader, fromPiece, rng, config) {
    const pieceData = loader.getPiece(fromPiece.name)?.data;
    if (!pieceData) return;
    const conns = loader.getConnectors(pieceData);
    const allConns = [...(conns.exits || []), ...(conns.entrance ? [conns.entrance] : [])];
    const available = allConns.filter(c => {
        const key = connectorKey(c);
        return !(fromPiece.usedExitKeys?.has(key)) && key !== fromPiece.usedEntranceKey;
    });
    if (available.length === 0) return;
    const startConn = rng.choice(available);
    let branchLen = rng.nextInt(config.sideBranchLength[0], config.sideBranchLength[1]);
    let lastPlaced = fromPiece;
    let attachConn = startConn;

    while (branchLen-- > 0) {
        const segName = loader.getPiecesByType('corridor') ? rng.choice(loader.getPiecesByType('corridor')) : null;
        if (!segName) break;
        const segData = loader.getPiece(segName).data;
        const { entrance } = loader.getConnectors(segData);
        if (!entrance) break;
        const { offset, rotation } = calculatePieceTransform(attachConn, lastPlaced, entrance);
        const newPiece = { name: segName, offset, rotation, usedExitKeys: new Set(), usedEntranceKey: connectorKey(entrance) };
        pieces.push(newPiece);
        lastPlaced.usedExitKeys?.add(connectorKey(attachConn));
        lastPlaced = newPiece;

        const segConns = loader.getConnectors(segData);
        let nextExits = [...(segConns.exits || [])];
        if (segConns.entrance) nextExits = nextExits.filter(c => connectorKey(c) !== lastPlaced.usedEntranceKey);
        if (nextExits.length === 0) break;
        attachConn = rng.choice(nextExits);
    }

    // Cap branch
    const capCandidates = [...loader.getPiecesByType('room'), ...loader.getPiecesByType('deadend')].filter(Boolean);
    const capName = capCandidates.length ? rng.choice(capCandidates) : null;
    if (!capName) return;
    const capData = loader.getPiece(capName).data;
    const { entrance } = loader.getConnectors(capData);
    if (!entrance) return;
    const { offset, rotation } = calculatePieceTransform(attachConn, lastPlaced, entrance);
    pieces.push({ name: capName, offset, rotation, usedEntranceKey: connectorKey(entrance) });
    lastPlaced.usedExitKeys?.add(connectorKey(attachConn));
}

export function attachFinalPiece(pieces, loader, lastPiece, rng, finalPieceName) {
    const lastPieceData = loader.getPiece(lastPiece.name).data;
    const conns = loader.getConnectors(lastPieceData);
    let available = [...(conns.exits || [])];
    if (conns.entrance) available.push(conns.entrance);
    available = available.filter(c => {
        const key = connectorKey(c);
        return !(lastPiece.usedExitKeys?.has(key)) && key !== lastPiece.usedEntranceKey;
    });
    if (available.length === 0) {
        console.error(`Cannot attach final piece: ${lastPiece.name} has no available connectors.`);
        return false;
    }
    const exitConnector = rng.choice(available);
    const exitKey = connectorKey(exitConnector);
    const finalPieceData = loader.getPiece(finalPieceName).data;
    const { entrance: entranceConnector } = loader.getConnectors(finalPieceData);
    if (!entranceConnector) {
        console.error(`Final piece ${finalPieceName} has no entrance connector!`);
        return false;
    }
    const { offset, rotation } = calculatePieceTransform(exitConnector, lastPiece, entranceConnector);
    lastPiece.usedExitKeys?.add(exitKey);
    pieces.push({ name: finalPieceName, offset, rotation, isFinal: true, usedEntranceKey: connectorKey(entranceConnector) });
    return true;
}

export function capUnusedExits(pieces, loader, rng) {
    const deadendCandidates = loader.getPiecesByType('deadend') || [];
    const roomCandidates = loader.getPiecesByType('room') || [];
    const deadendName = deadendCandidates.length ? rng.choice(deadendCandidates) : (roomCandidates.length ? rng.choice(roomCandidates) : null);
    if (!deadendName) return;

    for (const piece of pieces.slice()) {
        if (piece.isFinal) continue;
        const pieceData = loader.getPiece(piece.name)?.data;
        if (!pieceData) continue;
        const conns = loader.getConnectors(pieceData);
        const allConns = [...(conns.exits || []), ...(conns.entrance ? [conns.entrance] : [])];
        for (const exit of allConns) {
            const key = connectorKey(exit);
            if (piece.usedExitKeys?.has(key) || key === piece.usedEntranceKey) continue;
            const deadendData = loader.getPiece(deadendName)?.data;
            if (!deadendData) continue;
            const { entrance } = loader.getConnectors(deadendData);
            if (!entrance) continue;
            const { offset, rotation } = calculatePieceTransform(exit, piece, entrance);
            pieces.push({ name: deadendName, offset, rotation, usedEntranceKey: connectorKey(entrance) });
            piece.usedExitKeys?.add(key);
        }
    }
}