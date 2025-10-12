import * as THREE from 'three';

export class AnimationSystem {
    constructor() {
        this.mixer = null;
        this.clips = new Map();
        this.actions = {}; // Cache actions
        this.currentState = 'IDLE';

        // Parameters
        this.transitionDuration = 0.2;
        this.playbackSpeed = 1.0;

        // State definitions with blend weights
        this.states = {
            IDLE: { animation: 'Idle', weight: 0 },
            WALKING: { animation: 'Walk', weight: 0 },
            RUNNING: { animation: 'Run', weight: 0 },
            STRAFE_LEFT: { animation: 'StrafeLeft', weight: 0 },
            STRAFE_RIGHT: { animation: 'StrafeRight', weight: 0 },
            JUMPING: { animation: 'Jump', weight: 0 },
            FALLING: { animation: 'Fall', weight: 0 }
        };

        // Adjusted speed thresholds: walk at base speed (3.0), run at 3.0 * 1.8 = 5.4
        this.walkThreshold = 0.1;
        this.runThreshold = 4.0; // Increased from 3.0 to better distinguish walk from run
    }

    initialize(gltf, character) {
        this.mixer = new THREE.AnimationMixer(character);
        this.clips.clear();
        this.actions = {};

        // Extract and normalize animation clip names
        gltf.animations.forEach(clip => {
            const normalizedName = this.normalizeAnimationName(clip.name);
            if (normalizedName) {
                this.clips.set(normalizedName, clip);
            }
        });

        console.log('Available animations:', Array.from(this.clips.keys()));
        
        // Initialize all potential actions
        for (const state in this.states) {
            const animName = this.states[state].animation;
            const clip = this.clips.get(animName);
            if (clip) {
                const action = this.mixer.clipAction(clip);
                action.play();
                action.setEffectiveWeight(0);
                this.actions[state] = action;
            }
        }
    }

    normalizeAnimationName(name) {
        // Common name variations to standard names
        const nameMap = {
            'idle': 'Idle',
            'walk': 'Walk',
            'walking': 'Walk',
            'run': 'Run',
            'running': 'Run',
            'jump': 'Jump',
            'jumping': 'Jump',
            'fall': 'Fall',
            'falling': 'Fall',
            'strafeleft': 'StrafeLeft',
            'straferight': 'StrafeRight',
        };

        const lowerName = name.toLowerCase().replace(/[^a-z0-9]/g, ''); // Sanitize name
        for (const [key, value] of Object.entries(nameMap)) {
            if (lowerName.includes(key)) {
                return value;
            }
        }

        return null;
    }
    
    updateFromController(controller) {
        if (!controller.character || !this.mixer) return;

        const horizontalSpeed = Math.sqrt(
            controller.velocity.x * controller.velocity.x +
            controller.velocity.z * controller.velocity.z
        );
        const isRunning = horizontalSpeed > this.runThreshold;
        const isWalking = horizontalSpeed > this.walkThreshold && !isRunning;
        
        // Get animation blend values from controller
        const forward = controller.animationState.forward;
        const strafe = controller.animationState.strafe;

        // Reset all weights
        for (const state in this.states) {
            this.states[state].weight = 0;
        }

        if (!controller.isGrounded) {
            if (controller.velocity.y > 0.1) this.states.JUMPING.weight = 1;
            else this.states.FALLING.weight = 1;
        } else {
            if (isWalking || isRunning) {
                // Use absolute values for animation intensity
                const forwardIntensity = Math.abs(forward);
                const strafeIntensity = Math.abs(strafe);
                
                // Primary movement animation (forward/back)
                if (forwardIntensity > 0.01) {
                    this.states[isRunning ? 'RUNNING' : 'WALKING'].weight = forwardIntensity;
                }
                
                // Strafe animations
                if (strafeIntensity > 0.01) {
                    if (strafe > 0) {
                        this.states.STRAFE_RIGHT.weight = strafeIntensity;
                    } else {
                        this.states.STRAFE_LEFT.weight = strafeIntensity;
                    }
                }
            }
        }

        // Idle weight is the inverse of all other movement weights
        const totalMovementWeight = Object.values(this.states).reduce((sum, s) => {
            return s !== this.states.IDLE ? sum + s.weight : sum;
        }, 0);
        this.states.IDLE.weight = Math.max(0, 1.0 - totalMovementWeight);
    }
    
    update(delta) {
        if (this.mixer) {
            // Smoothly transition action weights
            for (const state in this.actions) {
                const action = this.actions[state];
                const targetWeight = this.states[state].weight;
                const currentWeight = action.getEffectiveWeight();
                // Faster lerp (0.15 instead of 0.1) for more responsive animation transitions
                action.setEffectiveWeight(currentWeight + (targetWeight - currentWeight) * 0.15);
            }
            this.mixer.update(delta);
        }
    }
}