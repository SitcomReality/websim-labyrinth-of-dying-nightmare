import * as THREE from 'three';

/**
 * Calculates the world position of a connector on a given map piece.
 * @param {object} connector - The connector object with position and rotation.
 * @param {object} piece - The placed map piece with its offset and rotation.
 * @returns {THREE.Vector3} The world position of the connector.
 */
function getConnectorWorldPosition(connector, piece) {
    const localPos = new THREE.Vector3(
        connector.position.x,
        connector.position.y,
        connector.position.z
    );

    // Rotate the local connector position by the piece's rotation
    const rotationMatrix = new THREE.Matrix4().makeRotationY(piece.rotation);
    localPos.applyMatrix4(rotationMatrix);

    // Add the piece's world offset
    localPos.add(piece.offset);

    return localPos;
}

/**
 * Calculates the world yaw (Y-axis rotation) of a connector.
 * @param {object} connector - The connector object with its local rotation.
 * @param {object} piece - The placed map piece with its world rotation.
 * @returns {number} The world yaw of the connector in radians.
 */
function getConnectorWorldYaw(connector, piece) {
    return piece.rotation + (connector.rotation.y || 0);
}

/**
 * Calculates the required transform (offset and rotation) for a new piece
 * to connect its entrance connector to an existing piece's exit connector.
 * @param {object} exitConnector - The connector on the existing piece.
 * @param {object} currentPiece - The existing, already placed piece.
 * @param {object} entranceConnector - The entrance connector on the new piece.
 * @returns {{offset: THREE.Vector3, rotation: number}} The calculated transform for the new piece.
 */
export function calculatePieceTransform(exitConnector, currentPiece, entranceConnector) {
    const exitWorldPos = getConnectorWorldPosition(exitConnector, currentPiece);
    const exitWorldYaw = getConnectorWorldYaw(exitConnector, currentPiece);

    const entranceLocalPos = new THREE.Vector3(
        entranceConnector.position.x,
        entranceConnector.position.y,
        entranceConnector.position.z
    );
    const entranceLocalYaw = entranceConnector.rotation.y || 0;

    // 1. Calculate the required rotation for the new piece.
    // The new piece's entrance must face the opposite direction of the current piece's exit.
    const requiredEntranceWorldYaw = exitWorldYaw + Math.PI;
    const newPieceRotation = requiredEntranceWorldYaw - entranceLocalYaw;

    // 2. Rotate the new piece's entrance connector position by its new world rotation.
    const rotationMatrix = new THREE.Matrix4().makeRotationY(newPieceRotation);
    const rotatedEntranceLocalPos = entranceLocalPos.clone().applyMatrix4(rotationMatrix);

    // 3. Calculate the new piece's offset (its world position).
    // The offset is the target world position minus the rotated local position of the connector.
    const newPieceOffset = exitWorldPos.clone().sub(rotatedEntranceLocalPos);

    return { offset: newPieceOffset, rotation: newPieceRotation };
}