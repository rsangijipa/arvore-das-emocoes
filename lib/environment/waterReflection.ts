import * as THREE from "three";

/**
 * Reflexo plano do lago.
 *
 * A paisagem e desenhada de novo a partir de uma camera espelhada sob a agua, em
 * resolucao menor. So entra o que esta na camada REFLECTED: ceu, relevo, floresta
 * e o que fica na margem. A copa da arvore fica de fora de proposito (custa caro
 * e, do angulo em que o lago aparece, nunca se reflete nele).
 */

export const REFLECTED_LAYER = 1;
/** mascara de quem aparece na cena E no reflexo */
export const REFLECTED_MASK = 0b11;

const UP = new THREE.Vector3(0, 1, 0);

export class WaterReflection {
  readonly target: THREE.WebGLRenderTarget;
  /** leva um ponto do mundo para a coordenada de textura do reflexo */
  readonly matrix = new THREE.Matrix4();
  private readonly camera = new THREE.PerspectiveCamera();
  private readonly look = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private readonly plane = new THREE.Plane();
  private readonly clip = new THREE.Vector4();
  private readonly corner = new THREE.Vector4();

  constructor(
    width: number,
    private readonly level: number,
  ) {
    this.target = new THREE.WebGLRenderTarget(width, Math.round(width * 0.5625), {
      type: THREE.HalfFloatType,
      generateMipmaps: false,
    });
    this.camera.layers.set(REFLECTED_LAYER);
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, viewer: THREE.PerspectiveCamera) {
    const { camera, look, eye } = this;
    eye.setFromMatrixPosition(viewer.matrixWorld);
    if (eye.y <= this.level) return;

    viewer.getWorldDirection(look).add(eye);
    camera.position.set(eye.x, 2 * this.level - eye.y, eye.z);
    camera.lookAt(look.x, 2 * this.level - look.y, look.z);
    camera.updateMatrixWorld();
    camera.projectionMatrix.copy(viewer.projectionMatrix);

    this.matrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse);
    this.clipBelowWater();

    const previousTarget = renderer.getRenderTarget();
    const shadowUpdate = renderer.shadowMap.autoUpdate;
    // reaproveita a sombra que ja existe: refazer aqui custaria em dobro
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.state.buffers.depth.setMask(true);
    if (!renderer.autoClear) renderer.clear();
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = shadowUpdate;
    renderer.setRenderTarget(previousTarget);
  }

  /** plano de corte obliquo (Lengyel): nada que esta sob a agua entra no reflexo */
  private clipBelowWater() {
    const { camera, plane, clip, corner } = this;
    const projection = camera.projectionMatrix;
    const e = projection.elements;
    plane.set(UP, -this.level).applyMatrix4(camera.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    corner.set(
      (Math.sign(clip.x) + e[8]) / e[0],
      (Math.sign(clip.y) + e[9]) / e[5],
      -1,
      (1 + e[10]) / e[14],
    );
    clip.multiplyScalar(2 / clip.dot(corner));
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + 1 - 0.003;
    e[14] = clip.w;
    camera.projectionMatrixInverse.copy(projection).invert();
  }

  dispose() {
    this.target.dispose();
  }
}
