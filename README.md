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

`lib/theme/scene-tokens.ts` define `high`, `medium` e `safe`. A cena mede o próprio desempenho: primeiro reduz a resolução, depois o perfil.

| Parâmetro de URL | Valores | Para quê |
| --- | --- | --- |
| `qualidade` | `alta`, `media`, `leve` | fixa o perfil e desliga o ajuste automático |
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
