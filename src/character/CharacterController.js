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

        // --- Gravity and Vertical Movement ---
        const floorYHere = this.collision?.getHeightAt(this.character.position.x, this.character.position.z);
        
        // Check if character is currently grounded/snapped to floor. Use a slightly larger tolerance to prevent falling immediately after spawning slightly elevated.
        // Use a small tolerance so short upward movement from a jump isn't immediately considered grounded.
        this.isGrounded = floorYHere != null && (this.character.position.y - floorYHere) <= 0.05; 
        
        if (this.isGrounded) {
            // Snap to floor if close enough, and reset vertical velocity if moving downwards
            // Only snap when character is at or slightly below the floor threshold
            this.character.position.y = floorYHere;
            if (this.velocity.y <= 0.01) this.velocity.y = 0;
        } else {
            // Apply gravity
            this.velocity.y += this.stats.gravity * delta;
        }

        // --- Horizontal Movement Calculation ---
        const isRunning = inputManager.isKeyPressed('ShiftLeft') || inputManager.isKeyPressed('ShiftRight');
        const currentSpeed = this.stats.moveSpeed * (isRunning ? this.stats.runSpeedMultiplier : 1.0);
        const isRightMouseDown = inputManager.isMouseButtonPressed(2);

        let moveDirection = new THREE.Vector3();
        if (inputManager.isKeyPressed('KeyW')) moveDirection.z = 1;
        else if (inputManager.isKeyPressed('KeyS')) moveDirection.z = -1;
        if (inputManager.isKeyPressed('KeyA')) moveDirection.x = -1;
        else if (inputManager.isKeyPressed('KeyD')) moveDirection.x = 1;

        // Reset horizontal velocity unless input is detected
        this.velocity.x = 0;
        this.velocity.z = 0;

        // Get camera's forward and right vectors, ignoring verticality
        const cameraForward = new THREE.Vector3();
        this.camera.getWorldDirection(cameraForward);
        cameraForward.y = 0;
        cameraForward.normalize();
        const cameraRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), cameraForward).normalize();

        let targetRotationY;

        if (moveDirection.lengthSq() > 0) {
            if (isRightMouseDown) {
                // Right mouse down: Character faces camera direction. A/D strafe relative to camera.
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
        
        // --- Apply Horizontal Movement & Collision ---
        const dx = this.velocity.x * delta;
        const dz = this.velocity.z * delta;
        const currentX = this.character.position.x;
        const currentZ = this.character.position.z;
        const nextX = currentX + dx;
        const nextZ = currentZ + dz;
        
        let actualX = currentX;
        let actualZ = currentZ;

        // Perform basic collision check (check if the intended new center point is walkable)
        if (this.collision && (dx !== 0 || dz !== 0)) {
             // 1. Try moving diagonally (X and Z)
            if (this.collision.isWalkable(nextX, nextZ)) {
                actualX = nextX;
                actualZ = nextZ;
            } 
            // 2. If blocked diagonally, try moving along X axis only
            else if (dx !== 0 && this.collision.isWalkable(nextX, currentZ)) {
                actualX = nextX;
            }
            // 3. If blocked diagonally and X, try moving along Z axis only
            else if (dz !== 0 && this.collision.isWalkable(currentX, nextZ)) {
                actualZ = nextZ;
            }
        } else {
            // Free movement if no collision manager or no movement input
            actualX = nextX;
            actualZ = nextZ;
        }
        
        this.character.position.x = actualX;
        this.character.position.z = actualZ;
        

        // --- Jumping ---
        // Fix ReferenceError: use character position for isWalkable check
        if (inputManager.isKeyPressed('Space') && this.collision && this.collision.isWalkable(this.character.position.x, this.character.position.z) && this.isGrounded) {
            this.jump();
        }

        // --- Apply Vertical Velocity & Final Floor Snap ---
        this.character.position.y += this.velocity.y * delta;
        
        const floorYN = this.collision?.getHeightAt(this.character.position.x, this.character.position.z);

        if (floorYN != null) {
            // Only snap to floor when we've moved to or below the floor plane (allow small airborne clearance)
            if (this.character.position.y <= floorYN + 0.05) {
                this.character.position.y = floorYN;
                this.velocity.y = 0;
                this.isGrounded = true;
            } else {
                this.isGrounded = false;
            }
        } else {
            // If we are outside the map bounds (floorYN is null), we are falling/floating in the void.
            this.isGrounded = false;
        }
    }

    jump() {
        if (this.isGrounded) {
            this.velocity.y = this.stats.jumpVelocity;
            this.isGrounded = false;
        }
    }
}