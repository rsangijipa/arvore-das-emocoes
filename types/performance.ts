export type QualityProfile = "high" | "medium" | "safe";

export type QualityConfig = {
  profile: QualityProfile;

  // ------------------------------------------------------------------ tela
  /** teto de densidade de pixels no desktop e no toque */
  dpr: number;
  mobileDpr: number;
  /** oclusao de ambiente, brilho e tone mapping em passe final */
  postprocessing: boolean;

  // ---------------------------------------------------------------- arvore
  /** raminhos na copa (cada um carrega `sprig.leaves` folhas) */
  sprigCount: number;
  sprig: { leaves: number; segmentsU: number; segmentsV: number; serrated: boolean };
  /** ordens de ramificacao lateral */
  branchOrder: number;
  /** multiplicador de tesselacao da casca (0.5 - 1) */
  detail: number;
  /** passos de paralaxe na casca (0 = so normal map) */
  barkRelief: number;
  /** densidade de raminhos por galho fino */
  leafDensity: number;
  windStrength: number;

  // ------------------------------------------------------------------- luz
  shadowMapSize: 1024 | 2048 | 4096;
  /** quadros entre atualizacoes da sombra (0 = so quando o sol muda) */
  shadowInterval: 0 | 1 | 2;

  // -------------------------------------------------------------- ambiente
  /** lado das texturas PBR assadas na GPU */
  surfaceResolution: 512 | 1024 | 2048;
  clouds: { resolution: 1024 | 2048 | 3072; steps: number };
  terrain: { segments: number; growth: number };
  /** reflexo do lago: largura em pixels e quadros entre atualizacoes */
  water: { width: number; interval: number };
  grass: { tufts: number; blades: number; radius: number };
  /** arvores distantes (impostores) */
  forest: { count: number; cell: 256 | 512 | 1024 };
  flowers: number;
  rocks: number;
  shrubs: number;
  /** samambaias na sombra da arvore e em volta do tronco caido */
  ferns: number;
  /** touceiras de junco e folhas de ninfeia na margem */
  reeds: number;
  lilies: number;
  /** folhas caidas no chao */
  litter: number;

  // ------------------------------------------------------------------ vida
  /** poeira de vento suspensa no ar (0 desliga) */
  windParticles: number;
  /** sementes de dente-de-leao a deriva */
  seeds: number;
  /** feixes de sol que atravessam a copa */
  sunShafts: number;
  birds: number;
  butterflies: number;
  fireflies: number;
};
