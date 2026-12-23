import * as THREE from "three";

import { radiusAtParam, type BranchSegment } from "@/lib/tree/generateTree";

/**
 * Constroi a madeira da arvore (tronco + galhos + raizes) como UMA geometria.
 *
 * - Cada eixo e costurado do inicio a ponta: a continuacao apical nao e um tubo
 *   novo encaixado no anterior, entao a casca corre sem emenda pelo tronco.
 * - Frames de transporte paralelo (sem a torcao que o Frenet da em curvas em S).
 * - Alargamento da base alinhado com as raizes reais, nao com lobos genericos.
 * - UV proporcional ao raio: a placa da casca tem o mesmo desenho no tronco e no
 *   galho, em vez de esticar.
 * - Normais analiticas com a costura fechada: nenhum risco vertical no tronco.
 */

export type BarkQuality = {
  /** multiplicador de tesselacao (0.55 - 1) */
  detail: number;
};

type Ring = {
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  radius: number;
  /** distancia desde o inicio do eixo */
  along: number;
  depth: number;
};

type Buffers = {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  flex: number[];
  moss: number[];
  /** raio local em metros: dosa o relevo */
  girth: number[];
  indices: number[];
};

const TINT_OLD = new THREE.Color(1, 1, 1);
const TINT_YOUNG = new THREE.Color(1.08, 0.98, 0.74);
/** metros cobertos por uma repeticao da textura de casca */
const BARK_TILE = 0.4;

function collectRings(chain: BranchSegment[], detail: number): Ring[] {
  const rings: Ring[] = [];
  let along = 0;

  chain.forEach((segment, index) => {
    const thick = segment.kind === "trunk" || segment.depth <= 1;
    const perMeter = segment.kind === "root" ? 18 : segment.kind === "trunk" ? 44 * detail : thick ? 17 : 11;
    const steps = THREE.MathUtils.clamp(Math.round(segment.length * perMeter * detail), 3, 96);

    for (let i = index === 0 ? 0 : 1; i <= steps; i += 1) {
      const t = i / steps;
      rings.push({
        point: segment.curve.getPointAt(t),
        tangent: segment.curve.getTangentAt(t).normalize(),
        radius: radiusAtParam(segment.radiusBottom, segment.radiusTop, t),
        along: along + segment.length * t,
        depth: segment.depth,
      });
    }
    along += segment.length;
  });

  return rings;
}

function radialSegmentsFor(chain: BranchSegment[], detail: number) {
  const { kind, depth, radiusBottom } = chain[0];
  if (kind === "trunk") return Math.max(20, Math.round(120 * detail * detail));
  if (kind === "root") return Math.max(7, Math.round(14 * detail));
  if (radiusBottom > 0.05) return Math.max(10, Math.round(30 * detail));
  if (depth <= 2) return Math.max(6, Math.round(11 * detail));
  return detail > 0.7 ? 6 : 4;
}

type Knot = { angle: number; height: number; size: number; bulge: number; pit: number };

/**
 * Cicatrizes do tronco: nos onde um galho caiu e a casca fechou por cima, e uma
 * toca virada para quem chega. `pit` afunda o centro; `bulge` levanta o anel.
 */
const KNOTS: Knot[] = [
  { angle: 1.12, height: 1.18, size: 0.105, bulge: 0.05, pit: 0.15 },
  { angle: 2.35, height: 0.72, size: 0.085, bulge: 0.045, pit: 0.02 },
  { angle: 0.35, height: 1.62, size: 0.06, bulge: 0.035, pit: 0.028 },
  { angle: 1.95, height: 1.72, size: 0.07, bulge: 0.04, pit: 0.012 },
  { angle: 4.1, height: 1.02, size: 0.1, bulge: 0.055, pit: 0.02 },
  { angle: 5.4, height: 1.5, size: 0.075, bulge: 0.04, pit: 0.03 },
];

/** deslocamento radial (m) e sombra das cicatrizes num ponto do tronco */
function scarAt(angle: number, height: number, radius: number, target: { offset: number; shade: number }) {
  target.offset = 0;
  target.shade = 1;
  for (const knot of KNOTS) {
    let turn = Math.abs(angle - knot.angle) % (Math.PI * 2);
    if (turn > Math.PI) turn = Math.PI * 2 - turn;
    // ovais em pe: a madeira cresce mais para cima do que para os lados
    const away = Math.hypot((turn * radius) / knot.size, (height - knot.height) / (knot.size * 1.45));
    if (away > 2.4) continue;
    target.offset += knot.bulge * Math.exp(-Math.pow((away - 1.05) / 0.42, 2));
    const inside = 1 - THREE.MathUtils.smoothstep(away, 0.35, 0.95);
    target.offset -= knot.pit * inside;
    if (knot.pit > 0.01) target.shade *= 1 - inside * Math.min(0.93, knot.pit * 9);
  }
  return target;
}

function buildAxis(
  chain: BranchSegment[],
  detail: number,
  seedOffset: number,
  referenceRadius: number,
  rootAngles: number[],
  out: Buffers,
) {
  const first = chain[0];
  const isTrunk = first.kind === "trunk";
  const isRoot = first.kind === "root";
  const rings = collectRings(chain, detail);
  const radial = radialSegmentsFor(chain, detail);
  const vertexOffset = out.positions.length / 3;
  const stride = radial + 1;

  const side = new THREE.Vector3();
  const other = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const outward = new THREE.Vector3();
  const color = new THREE.Color();
  const scar = { offset: 0, shade: 1 };

  const reference = Math.abs(rings[0].tangent.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  side.crossVectors(rings[0].tangent, reference).normalize();

  const baseCircumference = 2 * Math.PI * rings[0].radius;
  const repeatU = Math.max(1, Math.round(baseCircumference / BARK_TILE));
  let v = seedOffset * 3.7;

  for (let i = 0; i < rings.length; i += 1) {
    const ring = rings[i];
    if (i > 0) {
      const previous = rings[i - 1];
      rotation.setFromUnitVectors(previous.tangent, ring.tangent);
      side.applyQuaternion(rotation);
      side.addScaledVector(ring.tangent, -side.dot(ring.tangent)).normalize();
      const tile = Math.max(0.15, (2 * Math.PI * ring.radius) / repeatU);
      // placas mais altas que largas, como em carvalho
      v += ((ring.along - previous.along) / tile) * 0.72;
    }
    other.crossVectors(ring.tangent, side).normalize();

    let radius = ring.radius;
    if (first.isLateral && first.parentAttachRadius) {
      // colar do galho: engrossa so junto ao pai e some em poucos centimetros
      const swell = 1 + 0.85 * Math.exp(-ring.along / (first.parentAttachRadius * 1.25 + 0.004));
      radius = Math.min(radius * swell, Math.max(radius, first.parentAttachRadius * 0.94));
    }

    const thickness = THREE.MathUtils.clamp(ring.radius / referenceRadius, 0, 1);
    const flex = isRoot ? 0 : THREE.MathUtils.lerp(1.6, 0.2, Math.pow(thickness, 0.6));
    const young = THREE.MathUtils.clamp(1 - ring.radius / 0.035, 0, 1);
    color.copy(TINT_OLD).lerp(TINT_YOUNG, young);

    for (let j = 0; j <= radial; j += 1) {
      const u = (j % radial) / radial;
      const theta = u * Math.PI * 2;
      outward
        .copy(side)
        .multiplyScalar(Math.cos(theta))
        .addScaledVector(other, Math.sin(theta));

      let local = radius;
      let shade = 1;
      if (isTrunk) {
        const height = Math.max(0, ring.point.y);
        const angle = Math.atan2(outward.z, outward.x);
        // base alargada; cada raiz puxa um contraforte do tronco
        let buttress = 0;
        for (const rootAngle of rootAngles) {
          buttress += Math.pow(Math.max(0, Math.cos(angle - rootAngle)), 7);
        }
        local *= 1 + 0.42 * Math.exp(-height / 0.26) + Math.min(1.1, buttress) * 0.62 * Math.exp(-height / 0.3);
        // tronco velho nao e cilindrico: caneluras largas que se perdem na altura
        const fluting =
          Math.sin(theta * 3 + ring.along * 0.9 + seedOffset) * 0.046 +
          Math.sin(theta * 5 - ring.along * 1.6 + 1.7) * 0.034 +
          Math.sin(theta * 8 + ring.along * 1.1 + 0.6) * 0.02 +
          Math.sin(theta * 2 + ring.along * 2.3) * 0.03;
        local *= 1 + fluting;
        scarAt((angle + Math.PI * 2) % (Math.PI * 2), height, ring.radius, scar);
        local += scar.offset;
        // o vao entre dois contrafortes recebe menos ceu
        shade = scar.shade * (1 + Math.min(0, fluting) * 3.2);
      } else if (ring.radius > 0.012) {
        local *=
          1 +
          Math.sin(theta * 2 + ring.along * 5.1 + seedOffset * 9) * 0.045 +
          Math.sin(theta * 3 - ring.along * 8.3) * 0.03;
      }

      out.positions.push(
        ring.point.x + outward.x * local,
        ring.point.y + outward.y * local,
        ring.point.z + outward.z * local,
      );
      out.uvs.push((j / radial) * repeatU, v);
      out.colors.push(color.r * shade, color.g * shade, color.b * shade);
      out.flex.push(flex);
      out.girth.push(ring.radius);

      const damp = isRoot ? 0.9 : THREE.MathUtils.clamp(1 - ring.point.y / 1.05, 0, 1);
      const shelter = 0.35 + 0.65 * Math.max(0, outward.y) + 0.28 * Math.max(0, -outward.z);
      const upperLimb = !isRoot && ring.radius > 0.03 ? Math.max(0, outward.y) * 0.34 : 0;
      out.moss.push(THREE.MathUtils.clamp(damp * shelter + upperLimb, 0, 1));
    }
  }

  // normais pela malha ja deformada, com a costura compartilhada
  const at = (i: number, j: number, target: THREE.Vector3) => {
    const index = (vertexOffset + i * stride + (((j % radial) + radial) % radial)) * 3;
    return target.set(out.positions[index], out.positions[index + 1], out.positions[index + 2]);
  };
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (let i = 0; i < rings.length; i += 1) {
    for (let j = 0; j <= radial; j += 1) {
      at(i, j + 1, a).sub(at(i, j - 1, b));
      at(Math.min(rings.length - 1, i + 1), j, c).sub(at(Math.max(0, i - 1), j, d));
      a.cross(c).normalize();
      out.normals.push(a.x, a.y, a.z);
    }
  }

  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const p = vertexOffset + stride * i + j;
      const q = p + stride;
      out.indices.push(p, p + 1, q, p + 1, q + 1, q);
    }
  }
}

export function buildBarkGeometry(segments: BranchSegment[], quality: BarkQuality): THREE.BufferGeometry | null {
  if (segments.length === 0) {
    return null;
  }

  const out: Buffers = { positions: [], normals: [], uvs: [], colors: [], flex: [], moss: [], girth: [], indices: [] };
  const referenceRadius = segments.reduce((max, segment) => Math.max(max, segment.radiusBottom), 0.01);
  const rootAngles = segments
    .filter((segment) => segment.kind === "root")
    .map((segment) => {
      const end = segment.curve.getPoint(0.4);
      return Math.atan2(end.z, end.x);
    });

  let axis = 0;
  for (const segment of segments) {
    if (segment.isContinuation) {
      continue;
    }
    const chain: BranchSegment[] = [];
    for (let cursor: BranchSegment | undefined = segment; cursor; cursor = cursor.next) {
      chain.push(cursor);
    }
    buildAxis(chain, quality.detail, (axis % 17) * 0.37, referenceRadius, rootAngles, out);
    axis += 1;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(out.positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(out.normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(out.uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(out.colors, 3));
  geometry.setAttribute("aFlex", new THREE.Float32BufferAttribute(out.flex, 1));
  geometry.setAttribute("aMoss", new THREE.Float32BufferAttribute(out.moss, 1));
  geometry.setAttribute("aGirth", new THREE.Float32BufferAttribute(out.girth, 1));
  geometry.setIndex(out.indices);
  geometry.computeBoundingSphere();

  return geometry;
}
