import * as THREE from 'three';

export class NPCObject {
    constructor(config, name) {
        this.config = { ...config };
        this.name = name;
        this.container = new THREE.Group();
        this.mesh = null;
        this.isDisposed = false;
        this.createMesh();
    }
    createMesh() {
        if (this.mesh) {
            this.container.remove(this.mesh);
            this.mesh.geometry.dispose();
            this.mesh.material.dispose();
        }
        const geom = new THREE.CapsuleGeometry(0.3, 0.8, 4, 8);
        const mat = new THREE.MeshStandardMaterial({ color: this.config.color, metalness: 0.05, roughness: 0.8 });
        this.mesh = new THREE.Mesh(geom, mat);
        this.mesh.castShadow = true; this.mesh.receiveShadow = true;
        // Position mesh base at Y=0 (Capsule total height is 1.4, so center offset is 0.7)
        this.mesh.position.y = 0.7; 
        this.container.add(this.mesh);
    }

    setEditorVisibility(visible) { 
        if (this.mesh) this.mesh.visible = visible;
    }
    setType(t) { this.config.npcType = t; }
    setPropA(v) { this.config.propA = v; }
    setPropB(v) { this.config.propB = v; }
    setColor(color) { this.config.color = color; if (this.mesh?.material) this.mesh.material.color.setHex(color); }
    update() {}
    serialize() { return { name: this.name, type: 'npc', config: { ...this.config } }; }
    static deserialize(data) { return new NPCObject(data.config, data.name); }
    dispose() {
        if (this.mesh) { this.mesh.geometry?.dispose?.(); this.mesh.material?.dispose?.(); this.mesh.parent?.remove(this.mesh); this.mesh=null; }
        if (this.container?.parent) this.container.parent.remove(this.container);
    }
}

