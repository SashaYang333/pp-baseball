import * as THREE from "three";

const MATERIAL_TEXTURE_KEYS = [
  "map",
  "alphaMap",
  "aoMap",
  "bumpMap",
  "displacementMap",
  "emissiveMap",
  "envMap",
  "lightMap",
  "metalnessMap",
  "normalMap",
  "roughnessMap",
  "specularMap",
  "clearcoatMap",
  "clearcoatNormalMap",
  "clearcoatRoughnessMap",
  "sheenColorMap",
  "sheenRoughnessMap",
  "transmissionMap",
  "thicknessMap",
] as const;

export function disposeMaterial(
  mat: THREE.Material,
  disposedTextures: Set<THREE.Texture> = new Set(),
  disposedMaterials: Set<THREE.Material> = new Set()
): void {
  if (disposedMaterials.has(mat)) return;
  disposedMaterials.add(mat);

  const record = mat as unknown as Record<string, unknown>;
  for (const key of MATERIAL_TEXTURE_KEYS) {
    const tex = record[key];
    if (tex instanceof THREE.Texture && !disposedTextures.has(tex)) {
      disposedTextures.add(tex);
      tex.dispose();
    }
  }

  mat.dispose();
}

export function disposeObject3D(
  root: THREE.Object3D,
  options?: { removeChildren?: boolean }
): void {
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.InstancedMesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.LineLoop ||
      obj instanceof THREE.Points ||
      obj instanceof THREE.Sprite
    ) {
      const geom = obj.geometry;
      if (geom && !disposedGeometries.has(geom)) {
        disposedGeometries.add(geom);
        geom.dispose();
      }

      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          if (m) disposeMaterial(m, disposedTextures, disposedMaterials);
        }
      } else if (mat) {
        disposeMaterial(mat, disposedTextures, disposedMaterials);
      }

      if (obj instanceof THREE.InstancedMesh) {
        obj.dispose();
      }
    }
  });

  if (options?.removeChildren) {
    while (root.children.length > 0) {
      root.remove(root.children[0]);
    }
  }
}

export function disposeRenderer(
  renderer: THREE.WebGLRenderer,
  container?: HTMLElement | null
): void {
  renderer.dispose();
  const canvas = renderer.domElement;
  const parent = canvas.parentElement;
  if (parent && (!container || parent === container)) {
    parent.removeChild(canvas);
  }
}

export interface SafeWebGLRendererResult {
  renderer: THREE.WebGLRenderer;
  detachContextListeners: () => void;
}

export function createSafeWebGLRenderer(
  container: HTMLElement,
  options: THREE.WebGLRendererParameters = {},
  handlers?: {
    onContextLost?: () => void;
    onContextRestored?: () => void;
  }
): SafeWebGLRendererResult | null {
  if (!container) return null;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer(options);
  } catch {
    return null;
  }

  const canvas = renderer.domElement;

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    handlers?.onContextLost?.();
  };

  const handleContextRestored = () => {
    handlers?.onContextRestored?.();
  };

  canvas.addEventListener("webglcontextlost", handleContextLost);
  canvas.addEventListener("webglcontextrestored", handleContextRestored);

  const detachContextListeners = () => {
    canvas.removeEventListener("webglcontextlost", handleContextLost);
    canvas.removeEventListener("webglcontextrestored", handleContextRestored);
  };

  return { renderer, detachContextListeners };
}
