import * as THREE from 'three';
import { CameraBounds } from './camera-bounds.js';

export class CameraController {
    constructor(camera, container) {
        this.camera = camera;
        this.container = container;
        this.target = null; // The character to follow

        // State
        this.isLeftMouseDown = false;
        this.isRightMouseDown = false;
        this.lastMouseX = 0;
        this.lastMouseY = 0;
        
        // Parameters
        this.followDistance = 5.0;
        this.minZoom = 2.0;
        this.maxZoom = 15.0;
        this.zoomSpeed = 0.5;
        this.orbitSpeed = 0.005;
        this.followLerp = 0.08;
        this.cameraBehindLerp = 0.04; // Slower lerp for a smoother feel

        // Camera orientation relative to target
        this.yaw = 0;
        this.pitch = Math.PI / 6; // Angled down
        
        this.bounds = new CameraBounds(this);
        this.bounds.setEnabled(false); // Bounds are less useful for a follow cam
    }
    
    setTarget(target) {
        this.target = target;
        // Start the camera behind the character
        if (this.target) {
            this.yaw = this.target.rotation.y + Math.PI;
        }
    }

    handleMouseDown(event) {
        if (event.button === 0) { // Left mouse button
            this.isLeftMouseDown = true;
        } else if (event.button === 2) { // Right mouse button
            this.isRightMouseDown = true;
        }
        this.lastMouseX = event.clientX;
        this.lastMouseY = event.clientY;
    }

    handleMouseUp(event) {
        if (event.button === 0) {
            this.isLeftMouseDown = false;
        } else if (event.button === 2) {
            this.isRightMouseDown = false;
        }
    }

    handleMouseMove(event) {
        if (!this.target) return;

        const deltaX = event.clientX - this.lastMouseX;
        const deltaY = event.clientY - this.lastMouseY;

        // Only process mouse movement if a button is held down
        if (!this.isLeftMouseDown && !this.isRightMouseDown) {
             this.lastMouseX = event.clientX;
             this.lastMouseY = event.clientY;
            return;
        }

        this.yaw -= deltaX * this.orbitSpeed;
        this.pitch += deltaY * this.orbitSpeed;
        
        // Clamp pitch to prevent flipping
        this.pitch = Math.max(0.1, Math.min(Math.PI / 2 - 0.1, this.pitch));

        // Camera controller no longer directly manipulates the character's rotation.
        // It just manages the camera's yaw/pitch. The CharacterController will
        // use the camera's orientation to inform the character's rotation.

        this.lastMouseX = event.clientX;
        this.lastMouseY = event.clientY;
    }

    handleWheel(event) {
        // Inverted: scrolling up (negative deltaY) should zoom in (decrease distance),
        // so add the delta instead of subtracting to flip the control.
        this.followDistance += event.deltaY * 0.01 * this.zoomSpeed;
        this.followDistance = Math.max(this.minZoom, Math.min(this.maxZoom, this.followDistance));
    }

    update(deltaTime) {
        if (!this.target) return;

        // If no mouse buttons are down, the camera tries to move behind the player
        if (!this.isLeftMouseDown && !this.isRightMouseDown) {
            const preferredYaw = this.target.rotation.y + Math.PI;
            
            // Normalize angles to handle wrapping (e.g., from 2PI to 0)
            let yawDiff = preferredYaw - this.yaw;
            while (yawDiff > Math.PI) yawDiff -= 2 * Math.PI;
            while (yawDiff < -Math.PI) yawDiff += 2 * Math.PI;

            this.yaw += yawDiff * this.cameraBehindLerp;
        }

        // Calculate desired camera position using spherical coordinates
        const desiredPosition = new THREE.Vector3();
        const targetHeadPos = this.target.position.clone().add(new THREE.Vector3(0, 1.2, 0));
        
        desiredPosition.x = targetHeadPos.x + this.followDistance * Math.sin(this.yaw) * Math.cos(this.pitch);
        desiredPosition.y = targetHeadPos.y + this.followDistance * Math.sin(this.pitch);
        desiredPosition.z = targetHeadPos.z + this.followDistance * Math.cos(this.yaw) * Math.cos(this.pitch);

        // Smoothly interpolate camera position
        this.camera.position.lerp(desiredPosition, this.followLerp);
        
        // Always look at the character's head/upper body
        this.camera.lookAt(targetHeadPos);
    }
}