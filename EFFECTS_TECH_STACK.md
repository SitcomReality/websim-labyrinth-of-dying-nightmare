# Effects Compatibility Guide: Untitled Generic Dungeon Game

This document provides a brief overview of the core technologies and constraints of the main game project. This information is intended to help ensure that any experimental 3D effects developed in a separate testing environment will be compatible and easily integrated.

## 1. Core Rendering Technology

| Component | Detail | Constraints for Effects |
| :--- | :--- | :--- |
| **Engine** | **Three.js (v0.160.0)** | Effects must be written using the Three.js API. Compatibility with this specific version is crucial. |
| **Asset Format** | GLTF / GLB | Models are loaded via GLTFLoader. |
| **Materials** | `THREE.MeshStandardMaterial` | Assets and procedural geometry primarily use PBR (Physically Based Rendering) standard materials. Avoid unsupported shader features or non-standard materials unless fully self-contained. |
| **Renderer** | `THREE.WebGLRenderer` | Standard setup. Shadow mapping is enabled (`THREE.PCFSoftShadowMap`). |

## 2. Lighting & Environment

The environment setup defines how effects (especially volumetric or light-reactive ones) will look.

| Component | Detail | Notes |
| :--- | :--- | :--- |
| **Global Lighting** | `THREE.AmbientLight`, `THREE.DirectionalLight` | Directional light is the primary shadow caster. |
| **Local Lighting** | `THREE.PointLight` | Used extensively for torches and local illumination. Note: **Shadow casting is disabled on Point Lights** to manage performance/WebGLLimitations. |
| **Custom Effects**| Flickering, Noise (Time-based intensity modulation) | Local lights use custom effects (`flicker`, `noise`) applied via JavaScript, modifying `light.intensity` over time (`src/lights/light-object.js`). |
| **Fog** | `THREE.FogExp2` | Exponential fog is used for depth/mood management, controlled by `fogDensity`. |

## 3. World & Physics

The game uses a simplified, custom collision/physics system.

| Component | Detail | Notes |
| :--- | :--- | :--- |
| **Collision** | `CollisionManager` (Grid-based lookup) | Player movement is constrained to a pre-calculated, grid-based navigable surface derived from map piece assets. |
| **Map Structure** | Modular, Procedurally Generated | Levels are built from JSON map pieces (e.g., corridors, rooms) transformed and stitched together. |
| **Units** | 1 unit = 1 meter (standard Three.js scale). Map pieces are typically 4x4 or 8x8 units. | Scale matters for particle sizes and effect ranges. |

## 4. Character & Animation

| Component | Detail | Notes |
| :--- | :--- | :--- |
| **Cloning** | `SkeletonUtils.clone()` | Character models are deeply cloned, which is crucial for effects involving attachment or skinned meshes. |
| **Animation** | `THREE.AnimationMixer` | Animations are handled via a weight-blending system, transitioning between Idle, Walk, Run, Strafe, Jump, and Fall. |

