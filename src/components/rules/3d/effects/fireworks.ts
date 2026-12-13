import * as THREE from "three";

interface ConfettiParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
  maxLife: number;
}

const CONFETTI_COLORS = ["#E63946", "#F4A261", "#2A9D8F", "#38BDF8", "#FACC15", "#FFFFFF"];

export interface FireworksEffectHandle {
  triggerFireworks: (intensity?: "normal" | "light") => void;
  clear: () => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createFireworksEffect(group: THREE.Group): FireworksEffectHandle {
  const confettiGroup = new THREE.Group();
  group.add(confettiGroup);

  const particles: ConfettiParticle[] = [];
  const confettiGeom = new THREE.BoxGeometry(0.14, 0.08, 0.03);
  const confettiMats = CONFETTI_COLORS.map(
    (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
  );

  const spawnBurst = (origin: THREE.Vector3, count: number, baseLife = 2.0) => {
    for (let i = 0; i < count; i++) {
      const mat = confettiMats[i % confettiMats.length];
      const mesh = new THREE.Mesh(confettiGeom, mat);
      mesh.position.copy(origin);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.55;
      const speed = 3.2 + Math.random() * 4.5;

      const velocity = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 2.4,
        Math.sin(phi) * Math.sin(theta) * speed
      );

      confettiGroup.add(mesh);
      particles.push({
        mesh,
        velocity,
        spin: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10
        ),
        life: 0,
        maxLife: baseLife + Math.random() * 1.1,
      });
    }
  };

  const triggerFireworks = (intensity: "normal" | "light" = "normal") => {
    if (intensity === "light") {
      spawnBurst(new THREE.Vector3(-3.0, 3.2, -9.0), 12, 1.0);
      spawnBurst(new THREE.Vector3(3.0, 3.2, -9.0), 12, 1.0);
      return;
    }
    spawnBurst(new THREE.Vector3(0, 2.2, -1.5), 32);
    spawnBurst(new THREE.Vector3(-4.5, 2.4, -4.5), 24);
    spawnBurst(new THREE.Vector3(4.5, 2.4, -4.5), 24);
  };

  const update = (dt: number) => {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        confettiGroup.remove(p.mesh);
        particles.splice(i, 1);
        continue;
      }
      p.velocity.y -= 6.8 * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.rotation.z += p.spin.z * dt;

      const fade = Math.max(0, 1 - p.life / p.maxLife);
      p.mesh.scale.setScalar(fade);
    }
  };

  const clear = () => {
    for (let i = particles.length - 1; i >= 0; i--) {
      confettiGroup.remove(particles[i].mesh);
    }
    particles.length = 0;
  };

  const dispose = () => {
    clear();
    confettiGeom.dispose();
    confettiMats.forEach((m) => m.dispose());
  };

  return {
    triggerFireworks,
    clear,
    update,
    dispose,
  };
}
