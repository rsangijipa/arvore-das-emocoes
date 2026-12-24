# Árvore das Emoções

Experiência 3D contemplativa em Next.js: uma árvore gerada do zero a cada visita, com dez folhas que carregam mensagens de acolhimento.

## Executar localmente

```bash
npm install
npm run dev
```

## Cena 3D

Tudo o que aparece é gerado em tempo real: nenhum modelo, foto ou textura é baixado.

- **Um céu só para tudo** (`lib/graphics/atmosphere.ts`): céu, névoa, água, luz ambiente e sol leem as mesmas uniforms. Manhã, Dia, Tarde e Noite são quatro conjuntos de números em `lib/theme/scene-variant.ts`.
- **Texturas PBR assadas na GPU** (`lib/graphics/surfaceTextures.ts`): cada superfície nasce de um mapa de altura, do qual saem a cor e o normal map.
- **Nuvens volumétricas** (`lib/graphics/cloudBaker.ts`) assadas em ladrilhos, um pedaço por quadro.
- **Relevo** (`lib/environment/terrain.ts`): `terrainHeight(x, z)` é a fonte única de altura. Capim, pedras, flores, floresta e câmera perguntam para ela, por isso nada flutua.
- **Árvore** (`lib/tree/`): ramificação que obedece a um envelope de copa, casca contínua e raminhos com várias folhas translúcidas. Nos perfis alto e médio a casca tem profundidade real (`barkRelief.glsl.ts`): o raio de visão desce pelas fissuras e cada placa faz sombra na vizinha.
- **Uma folha por mensagem** (`lib/tree/leafStyle.ts`): fonte, cor, contorno e nervuras saem do próprio texto, então a mesma mensagem volta sempre na mesma folha. A folha 3D e o cartão SVG usam o mesmo desenho (`leafShape.ts`).
- **Lago com reflexo real** (`lib/environment/waterReflection.ts`): a paisagem é desenhada de novo vista por baixo da água. Só entra no espelho o que estiver na camada `REFLECTED_MASK`.
- **Vale habitado**: píer, barco, banco e cabana (`shoreGeometry.ts`), juncos, ninfeias e cisnes (`waterPlants.ts`), tronco caído, fungos e samambaias (`forestFloor.ts`), cachoeira e balões (`horizonGeometry.ts`). Os lugares fixos ficam em `landmarks.ts`; o capim e a floresta consultam o mesmo arquivo para não nascer na trilha nem na cabana.
- **Ar**: bruma do lago, fumaça e borrifo (`lib/graphics/vapor.ts`), feixes de sol pela copa (`SunShafts.tsx`), pólen, sementes de dente-de-leão e vagalumes (`AirLife.tsx`).
- **Floresta por impostores** (`lib/environment/forestImpostor.ts`): árvores 3D desenhadas uma vez num atlas com normais e reiluminadas a cada quadro.

### Perfis de qualidade

`lib/theme/scene-tokens.ts` define `ultra`, `high`, `medium` e `safe`. No modo automático a cena parte da placa de vídeo encontrada (`lib/graphics/gpuInfo.ts`) e mede o próprio desempenho: primeiro reduz a resolução, depois o perfil.

Em telefone e tablet, o modo automático ainda reduz a resolução a no máximo 1,5x, limita a 60 quadros, usa sombra de 1024, atualiza sombra e reflexo com menos frequência, planta menos capim e desliga o desfoque dos painéis (`trimForPhone`). A copa não muda, e quem escolhe um perfil no menu recebe o perfil inteiro.

O botão **Gráficos**, no canto superior direito, abre o menu de desempenho:

- **Na hora**: resolução da cena (50% a 150%), limite de quadros (livre, 120, 60 ou 30), contador de FPS e tela cheia.
- **Ao aplicar** (a paisagem se refaz atrás da tela de carregamento): qualidade geral, ou nove ajustes separados — texturas, sombras, copa, campo, montanhas, lago, nuvens, efeitos e vida no ar. `composeQuality` junta os nove num `QualityConfig`.

As escolhas ficam no `localStorage` (`store/useGraphicsStore.ts`).

### Carregamento

`store/useSceneStatus.ts` guarda o progresso real. As texturas são assadas uma por quadro (`bakeSurfaceTextures`) e a paisagem entra em etapas (`BUILD_STEPS`, em `World.tsx`), então a barra anda junto com o trabalho e a página não congela. A tela só sai depois de a cena inteira ter sido desenhada.

Textura é render target: descartá-la deixa preto qualquer material que ainda aponte para ela. Por isso toda a paisagem é remontada quando a receita das texturas muda (`key` em `World.tsx`).

| Parâmetro de URL | Valores | Para quê |
| --- | --- | --- |
| `qualidade` | `ultra`, `alta`, `media`, `leve` | fixa o perfil e desliga o ajuste automático |
| `semente` | número inteiro | reabre exatamente a mesma árvore |

Exemplo: `/?qualidade=alta&semente=7`

### Modos sensoriais

- **Completo**: vento, bichos, pólen e sementes de dia, vagalumes à noite, bruma e feixes de sol.
- **Calmo**: vento a 45% e cerca de um terço dos bichos e partículas.
- **Mínimo**: cena parada, sem partículas, vapores nem animais; barco, balões e cachoeira ficam imóveis.
- `prefers-reduced-motion` do sistema também retira animais, partículas, vapores e giro da câmera.

Os vagalumes pulsam devagar e fora de sincronia (um pulso a cada 5 a 9 segundos), bem abaixo do limite de três lampejos por segundo da WCAG 2.3.1. Lampião, feixes de sol e balões acesos só oscilam de leve, em ciclos de vários segundos.

## Arquitetura implementada

- Frontend PWA com Service Worker (`public/sw.js`) para cache de app shell, chunks do Next e assets 3D/texturas.
- Cache de `/api/quotes/*` com estrategia stale-while-revalidate para abrir rapido na segunda visita e manter funcionamento offline.
- Backend com Firestore para leitura da colecao `quotes` (com fallback local se Firebase nao estiver configurado).
- Colecao `user_interactions` para mapear tema/acao/quote com timestamp.
- Autenticação anônima (`signInAnonymously`); o UID vai no `Authorization: Bearer <ID token>` e o servidor valida com `verifyIdToken` — o dono das favoritas é sempre o UID do token, nunca um id enviado pelo cliente.
- Favoritos persistidos em nuvem na colecao `user_favorites` e espelhados localmente para resiliencia offline.

## Jardim

O botão **Caminhar** (ou a tecla `C`) troca a órbita pela primeira pessoa. No computador, `WASD` ou setas andam, `Shift` apressa e `Esc` volta. No celular, segure as setas na tela para andar e toque no botão **Caminhar** de novo para voltar. Nos dois, arrastar olha em volta. O clique continua abrindo as folhas.

À beira do lago há três canteiros (rosas, hibiscos e orquídeas), definidos em `lib/garden/beds.ts`. Grama e flores se dobram à passagem, e pétalas se soltam dos canteiros. Um clique no lago abre anéis na água. Perto de uma planta aparece uma lupa, que aproxima a câmera e mostra as vistas e animações dela; a versão detalhada só é carregada de perto. A oeste da árvore, um caminho leva à estufa das borboletas; na margem do lago há um tablado sobre o poço dos peixes. A roda do mouse dá zoom, e perto do tronco o botão "Colher mensagem" volta à órbita. `npm test` roda os testes da lógica do jardim.

## Programa para Windows

`desktop/` embrulha o site exportado num executável (Electron) que funciona sem internet e pede a placa de vídeo dedicada.

```bash
npm install
cd desktop
npm install
npm run dist
```

No Linux e no Mac o instalador precisa do [Wine](https://www.winehq.org) para ser gerado; o portátil não. Saem dois arquivos em `desktop/dist`:

- `Arvore-das-Emocoes-Portatil.exe`: arquivo único, abre com dois cliques.
- `Arvore-das-Emocoes-Instalador.exe`: instala com atalho e registra o programa como "Alto desempenho" nas configurações gráficas do Windows.

`F11` alterna a tela cheia. As frases são as de `data/quotes.ts` e as favoritas ficam só no computador. Os executáveis não têm assinatura digital: na primeira vez o Windows SmartScreen pede confirmação ("Mais informações", "Executar assim mesmo").

## Variaveis de ambiente

Copie `.env.example` para `.env.local` e preencha:

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
```

## Estrutura esperada no Firestore

- `quotes/{quoteId}`
  - `id`, `text`, `theme`, `tone`, `active`, `createdAt`, `updatedAt`, `author?`
- `user_interactions/{autoId}`
  - `sessionId`, `actionType`, `quoteId?`, `theme`, `createdAt`
- `user_favorites/{sessionId}`
  - `quoteIds: string[]`, `updatedAt`
