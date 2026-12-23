import type { SceneVariant } from "@/lib/theme/scene-variant";
import type { LeafStyle } from "@/lib/tree/leafStyle";
import type { QualityProfile } from "@/types/performance";
import type { EmotionalSceneProfile, SensoryMode } from "@/types/emotional-session";

export type TreeSceneApi = {
  pickRandomLeaf: () => void;
  pickLeaf: (index: number) => void;
};

export type TreeSceneProps = {
  seed: number;
  qualityProfile: QualityProfile;
  /** perfil escolhido na URL: a cena nao se rebaixa sozinha */
  qualityPinned: boolean;
  isMobile: boolean;
  /** tela em pe: a folha pousa em pe, como o cartao que a substitui */
  leafUpright: boolean;
  reduceMotion: boolean;
  sensoryMode: SensoryMode;
  emotionalProfile: EmotionalSceneProfile;
  introActive: boolean;
  /** o painel de mensagem esta aberto; quando vira false a folha volta */
  messageOpen: boolean;
  /** muda quando as frases sao redistribuidas (troca de tema): zera as "lidas" */
  quoteMappingKey: string;
  /** letra, cor e desenho de cada folha-mensagem, na ordem da copa */
  leafStyles: LeafStyle[];
  /** variante visual determinada pela hora do dia */
  sceneVariant: SceneVariant;
  onSuggestProfile: (profile: QualityProfile) => void;
  /** entrega a API imperativa da cena para a interface */
  onSceneApi: (api: TreeSceneApi) => void;
  onLeafPick: (leafIndex: number) => void;
  onLeafArrive: () => void;
  onLeafReleased: () => void;
  onHoverChange: (hovering: boolean) => void;
  onSceneReady: () => void;
  onContextLost: () => void;
  onContextRestored: () => void;
};
