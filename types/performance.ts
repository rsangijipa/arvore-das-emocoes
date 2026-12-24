/** do mais leve ao mais pesado */
export type QualityProfile = "safe" | "medium" | "high" | "ultra";

export type QualityConfig = {
  // ------------------------------------------------------------------ tela
  /** teto de densidade de pixels no desktop e no toque */
  dpr: number;
  mobileDpr: number;
  /** oclusao de ambiente, brilho e tone mapping em passe final */
  postprocessing: boolean;
  /** amostras da oclusao de ambiente (so com `postprocessing`) */
  occlusion: "low" | "medium" | "high";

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
  shadowInterval: 0 | 1 | 2 | 3;

  // -------------------------------------------------------------- ambiente
  /** lado das texturas PBR assadas na GPU */
  surfaceResolution: 512 | 1024 | 2048 | 4096;
  /** nitidez das texturas vistas de raspao (chao, casca) */
  anisotropy: 4 | 8 | 16;
  clouds: { resolution: 1024 | 2048 | 3072 | 4096; steps: number };
  /** `crag`: oitavas de ruido que esculpem a rocha das montanhas */
  terrain: { segments: number; growth: number; crag: number };
  /** reflexo do lago: largura em pixels e quadros entre atualizacoes */
  water: { width: number; interval: number };
  grass: { tufts: number; blades: number; radius: number };
  /** moitas maiores que levam o capim ate a margem do lago e o bosque */
  farGrass: { tufts: number; radius: number };
  /** arvores distantes (impostores) */
  forest: { count: number; cell: 512 | 1024 | 2048 };
  flowers: number;
  /** plantas em cada canteiro do jardim */
  garden: number;
  /** touceiras miudas em volta de quem caminha */
  nearGrass: number;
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
  /** petalas soltas sobre os canteiros */
  petals: number;
};

/** partes da cena que a pessoa pode ajustar uma a uma */
export type GraphicsDial =
  | "textures"
  | "shadows"
  | "foliage"
  | "meadow"
  | "landscape"
  | "water"
  | "sky"
  | "effects"
  | "life";

export type GraphicsMode = "auto" | "custom" | QualityProfile;

/** 0 = sem limite */
export type FrameCap = 0 | 30 | 60 | 120;

export type GraphicsSettings = {
  mode: GraphicsMode;
  /** so valem no modo `custom` */
  dials: Record<GraphicsDial, QualityProfile>;
  /** fracao da resolucao nativa; acima de 1 a cena e desenhada maior e reduzida */
  scale: number;
  frameCap: FrameCap;
  showStats: boolean;
};
