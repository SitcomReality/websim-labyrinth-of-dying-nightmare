import { SceneManager } from '../scene/scene-manager.js';
import { CameraController } from '../camera/camera-controller.js';
import { InputManager } from '../input/input-manager.js';
import { AssetManager } from '../assets/asset-manager.js';
import { MapManager } from '../map/map-manager.js';
import { ScreenManager } from '../ui/screen-manager.js';
import { SplashScreen } from '../ui/screens/splash-screen.js';
import { CharacterSelectScreen } from '../ui/screens/character-select-screen.js';
import { GameplayScreen } from '../ui/screens/gameplay-screen.js';
import { DungeonManager } from '../dungeon/dungeon-manager.js';
import { PlayerCharacter } from '../character/player-character.js';
import { CharacterController } from '../character/CharacterController.js';

export class App {
    constructor(loadingManager) {
        this.container = document.getElementById('canvas-container');
        this.loadingManager = loadingManager;
    }

    async initialize() {
        this.sceneManager = new SceneManager(this.container);
        this.inputManager = new InputManager(this.container);
        this.cameraController = new CameraController(this.sceneManager.camera, this.container);
        this.assetManager = new AssetManager(this.sceneManager, this.loadingManager);
        this.mapManager = new MapManager(this.sceneManager);
        this.lightController = new (await import('../lights/light-controller.js')).LightController(this.sceneManager);
        this.textController = new (await import('../text/text-controller.js')).TextController(this.sceneManager);
        this.shapeController = new (await import('../shapes/shape-controller.js')).ShapeController(this.sceneManager);
        this.connectorController = new (await import('../connectors/connector-controller.js')).ConnectorController(this.sceneManager);
        this.npcController = new (await import('../npc/npc-controller.js')).NPCController(this.sceneManager);
        
        // Initialize character systems
        this.player = null; // Will hold PlayerCharacter instance
        this.characterController = new CharacterController(this.sceneManager.camera, this.sceneManager.scene);
        
        // Collision system
        const { CollisionManager } = await import('../physics/collision-manager.js');
        this.collisionManager = new CollisionManager(this.sceneManager.scene, 0.5);
        
        // Initialize dungeon manager
        this.dungeonManager = new DungeonManager(this);

        this.setupUI();

        window.app = this;
        await this.assetManager.discoverAssets();
        await this.dungeonManager.initialize();

        this.setupEventListeners();
        this.animate();
    }
    
    setupUI() {
        const uiContainer = document.body;
        this.screenManager = new ScreenManager(uiContainer);

        const splash = new SplashScreen(this.screenManager);
        const charSelect = new CharacterSelectScreen(this.screenManager);
        const gameplay = new GameplayScreen(this.screenManager);

        this.screenManager.add('splash', splash);
        this.screenManager.add('character-select', charSelect);
        this.screenManager.add('gameplay', gameplay);
    }

    async startNewGame(kit) {
        try {
            console.log(`Starting new game with kit: ${kit}`);
            this.lastSelectedKit = kit; // Store for restarts

            // Clear old player if exists
            if (this.player) {
                this.player.dispose();
                this.player = null;
            }

            // Create and load new player character
            this.player = new PlayerCharacter(kit, this.assetManager, this.sceneManager);
            await this.player.load();
            
            // Set targets for controllers
            this.characterController.setCharacter(this.player.model);
            this.cameraController.setTarget(this.player.model);
            // provide collision to controller
            this.characterController.setCollisionManager(this.collisionManager);

            const seed = Date.now(); // TODO: Allow user input for seed
            
            // Get the calculated start position from the dungeon manager
            const startPosition = await this.dungeonManager.startNewDungeon(seed);
            // build collision grid from placed map
            this.collisionManager.buildFromMap(this.mapManager);
            // snap spawn to floor height
            const h = this.collisionManager.getHeightAt(startPosition.x, startPosition.z);
            if (h != null) startPosition.y = h + 0.2; // Raise character a bit more so initial jumps clear grounding tolerance
            
            // Apply start position to the player character model
            this.player.model.position.copy(startPosition);
            
            // Ensure character velocity is reset
            this.characterController.velocity.set(0, 0, 0);

            // --- New: start camera in tall top-down birds-eye position (center of grid) ---
            // Place camera at (0,50,0) looking straight down so each new game "swoops" into place consistently.
            this.sceneManager.camera.position.set(startPosition.x, 100, startPosition.z);
            this.cameraController.yaw = 0;
            this.cameraController.pitch = Math.PI / 2 - 0.01; // near-vertical down
            // Ensure camera immediately looks at center above the world (so initial render is correct)
            this.sceneManager.camera.lookAt(startPosition.x, 0, startPosition.z);

            this.screenManager.transitionTo('gameplay', { kit });
        } catch (e) {
            console.error('Failed to start new game', e);
            alert('Failed to start. Check console for details.');
        }
    }

    setupEventListeners() {
        // Camera controller now only listens for mouse events
        this.inputManager.on('mousemove', (e) => this.cameraController.handleMouseMove(e));
        this.inputManager.on('mousedown', (e) => this.cameraController.handleMouseDown?.(e));
        this.inputManager.on('mouseup',   (e) => this.cameraController.handleMouseUp?.(e));
        this.inputManager.on('wheel',     (e) => this.cameraController.handleWheel(e));
        window.addEventListener('resize', () => this.handleResize());

        // Remove the Spacebar shortcut for restarting the game.
        // It's now used for jumping.
    }

    handleResize() { this.sceneManager.handleResize(); }

    animate() {
        requestAnimationFrame(() => this.animate());
        const dt = 0.016; // A fixed delta time can be problematic, but fine for now
        
        // Update character controller if a player exists
        if (this.player) {
            this.characterController.update(dt, this.inputManager);
            this.player.update(dt, this.characterController); // Pass controller for animation state info
        }

        this.cameraController.update(dt);
        this.lightController.update(dt);
        this.textController.update(dt);
        this.shapeController.update(dt);
        this.connectorController.update(dt);
        this.npcController.update(dt);
        this.sceneManager.render();
    }
}