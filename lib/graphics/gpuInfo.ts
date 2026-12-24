import type { QualityProfile } from "@/types/performance";

/** o que o navegador conta sobre a placa que vai desenhar a cena */
export type GpuKind = "software" | "integrated" | "dedicated" | "unknown";

export type GpuInfo = {
  name: string;
  kind: GpuKind;
  /** ha WebGL2; sem ele a cena nao tem como existir */
  available: boolean;
};

/** "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)" -> "NVIDIA GeForce RTX 3060" */
export function readableGpuName(renderer: string) {
  const inside = /^ANGLE \((.*)\)$/.exec(renderer)?.[1];
  const model = inside ? (inside.split(", ")[1] ?? inside) : renderer;
  return model
    .replace(/^ANGLE Metal Renderer: /, "")
    .replace(/\(0x[0-9a-f]+\)/gi, "")
    .replace(/\s(Direct3D|OpenGL|Vulkan|vs_|ps_).*$/i, "")
    .replace(/\((R|TM)\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function classifyGpu(renderer: string): GpuKind {
  if (/swiftshader|llvmpipe|basic render|software/i.test(renderer)) return "software";
  if (/nvidia|geforce|quadro|\brtx\b|\bgtx\b/i.test(renderer)) return "dedicated";
  // Radeon RX/Pro e placa; "Radeon(TM) Graphics" e o video embutido do Ryzen
  if (/radeon.*\b(rx|pro|vii)\b|\bfirepro\b/i.test(renderer)) return "dedicated";
  if (/\barc\b.*\b[ab]\d{3}/i.test(renderer)) return "dedicated";
  if (/apple m\d/i.test(renderer)) return "dedicated";
  if (/intel|iris|uhd|radeon|adreno|mali|powervr|apple/i.test(renderer)) return "integrated";
  return "unknown";
}

let cached: GpuInfo | null = null;

/** abre um contexto minusculo so para perguntar o nome da placa, e o devolve */
export function readGpu(): GpuInfo {
  if (cached) return cached;
  cached = { name: "Placa não identificada", kind: "unknown", available: false };
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { powerPreference: "high-performance" });
    if (!gl) return cached;
    cached.available = true;
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const kind = classifyGpu(renderer);
    cached.kind = kind;
    cached.name = kind === "software" ? "Sem placa de vídeo (processador)" : readableGpuName(renderer) || cached.name;
  } catch {
    // sem WebGL2 a propria cena avisa
  }
  return cached;
}

/** palpite inicial do modo automatico; a medicao de quadros corrige depois */
export function detectProfile(): QualityProfile {
  const { kind } = readGpu();
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;

  if (kind === "software" || memory <= 2 || cores <= 3) return "safe";
  if (kind === "dedicated" && !coarsePointer) return "high";
  if (kind === "unknown" && memory >= 8 && cores >= 8 && !coarsePointer) return "high";
  return "medium";
}
