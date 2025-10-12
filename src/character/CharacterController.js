import * as THREE from 'three';

export class CharacterController {
    constructor(camera, scene) {
        this.character = null;
        this.camera = camera;
        this.scene = scene;

        // All character movement properties are stored here for easy access and modification
        this.stats = {
            moveSpeed: 3.0,
            runSpeedMultiplier: 1.8,
            turnSpeed: 5.0, // Radians per second for keyboard turning
            rotationLerp: 0.25, // Increased from 0.1 for faster, less jittery rotation
            gravity: -20.0,
            jumpVelocity: 8.0,
        };

        // State
        this.velocity = new THREE.Vector3();
        this.isGrounded = false;
        this.groundCheckDistance = 0.05; // Reduced for tighter ground detection
        this.groundCheckOffset = 0.01; // Reduced offset, just enough to start the ray above the surface

        // Animation state for the animation manager
        this.animationState = {
            forward: 0,
            strafe: 0,
        };

        // Helper objects
        this.raycaster = new THREE.Raycaster();
        // Collision
        this.collision = null;
    }

    setCharacter(character) {
        this.character = character;
        this.velocity.set(0, 0, 0);
        // Ensure character starts with zero rotation
        if (this.character) {
            this.character.rotation.set(0, 0, 0);
        }
    }
    
    setCollisionManager(cm) { this.collision = cm; }

    update(delta, inputManager) {
        if (!this.character) return;

        // --- Ground Check ---
        // Remove raycast ground check; use collision grid instead
        const floorYHere = this.collision?.getHeightAt(this.character.position.x, this.character.position.z);
        this.isGrounded = floorYHere != null && Math.abs(this.character.position.y - floorYHere) < 0.05;
        if (this.isGrounded) {
            this.character.position.y = floorYHere;
            if (this.velocity.y < 0) this.velocity.y = 0;
        } else {
            this.velocity.y += this.stats.gravity * delta;
        }

        // --- Input and Movement ---
        const isRunning = inputManager.isKeyPressed('ShiftLeft') || inputManager.isKeyPressed('ShiftRight');
        const currentSpeed = this.stats.moveSpeed * (isRunning ? this.stats.runSpeedMultiplier : 1.0);
        const isRightMouseDown = inputManager.isMouseButtonPressed(2);

        let moveDirection = new THREE.Vector3();
        if (inputManager.isKeyPressed('KeyW')) moveDirection.z = 1;
        else if (inputManager.isKeyPressed('KeyS')) moveDirection.z = -1;
        if (inputManager.isKeyPressed('KeyA')) moveDirection.x = -1;
        else if (inputManager.isKeyPressed('KeyD')) moveDirection.x = 1;

        // Get camera's forward and right vectors, ignoring verticality
        const cameraForward = new THREE.Vector3();
        this.camera.getWorldDirection(cameraForward);
        cameraForward.y = 0;
        cameraForward.normalize();
        const cameraRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), cameraForward).normalize();

        let targetRotationY;

        if (moveDirection.lengthSq() > 0) {
            if (isRightMouseDown) {
                // Right mouse down: Character faces movement direction. A/D strafe.
                const worldMoveDirection = cameraForward.clone().multiplyScalar(moveDirection.z)
                    .add(cameraRight.clone().multiplyScalar(-moveDirection.x));
                worldMoveDirection.normalize();
                
                this.velocity.x = worldMoveDirection.x * currentSpeed;
                this.velocity.z = worldMoveDirection.z * currentSpeed;
                
                // Character faces the direction it's moving
                targetRotationY = Math.atan2(worldMoveDirection.x, worldMoveDirection.z);
                
                // Set animation state based on input direction relative to character
                this.animationState.forward = moveDirection.z;
                this.animationState.strafe = moveDirection.x;
            } else {
                // No right mouse: WASD moves character in its local space. A/D turn.
                if (moveDirection.x !== 0) {
                    // A/D keys turn the character
                    this.character.rotation.y -= moveDirection.x * this.stats.turnSpeed * delta;
                }
                
                if (moveDirection.z !== 0) {
                    // W/S keys move forward/backward in character's facing direction
                    const characterForward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.character.quaternion);
                    this.velocity.x = characterForward.x * moveDirection.z * currentSpeed;
                    this.velocity.z = characterForward.z * moveDirection.z * currentSpeed;
                }
                
                targetRotationY = this.character.rotation.y;
                this.animationState.forward = moveDirection.z;
                this.animationState.strafe = 0;
            }
        } else {
            // No movement input
            this.velocity.x = 0;
            this.velocity.z = 0;
            targetRotationY = this.character.rotation.y;
            this.animationState.forward = 0;
            this.animationState.strafe = 0;
        }
        
        // Smoothly rotate character towards target rotation
        if (targetRotationY !== undefined) {
            let rotDiff = targetRotationY - this.character.rotation.y;
            // Normalize angle difference to [-PI, PI]
            while (rotDiff > Math.PI) rotDiff -= 2 * Math.PI;
            while (rotDiff < -Math.PI) rotDiff += 2 * Math.PI;
            this.character.rotation.y += rotDiff * this.stats.rotationLerp;
        }
        
        // --- Jumping with grid floor snap ---
        if (inputManager.isKeyPressed('Space') && this.collision && this.collision.isWalkable(nx, nz) && this.isGrounded) {
            this.jump();
        }
        const floorYN = this.collision?.getHeightAt(this.character.position.x, this.character.position.z);
        if (floorYN != null) {
            this.character.position.y += this.velocity.y * delta;
            if (this.character.position.y <= floorYN) {
                this.character.position.y = floorYN;
                this.velocity.y = 0;
                this.isGrounded = true;
            } else {
                this.isGrounded = false;
            }
        } else {
            this.character.position.y += this.velocity.y * delta;
        }
    }

    jump() {
        if (this.isGrounded) {
            this.velocity.y = this.stats.jumpVelocity;
            this.isGrounded = false;
        }
    }
}