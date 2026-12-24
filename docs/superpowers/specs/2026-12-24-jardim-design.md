# Jardim em volta da Árvore das Emoções

Status: desenho aprovado em 2026-12-24.

## Intenção

Um jardim hiper-realista, com texturas procedurais e partículas, reunindo aos poucos os
elementos botânicos das cenas do Sangi3D, instalado no computador para aproveitar a placa
de vídeo (alvo: RTX 3050 de 6 GB). A Árvore das Emoções é o ponto de partida.

## Objetivos

- Caminhar em primeira pessoa pelo vale, sem perder a órbita em volta da árvore.
- Chão convincente de perto.
- Canteiros de espécies portadas das cenas do Sangi3D, um módulo por espécie.
- Grama e flores reagem à passagem, a água ondula ao toque, pétalas voam.
- Manter o que já existe: folhas com mensagens, perfis de qualidade, programa de Windows.

## Fora do escopo

- Plantar, regar e ver crescer (fica para depois).
- Motor de física.
- Reaproveitar os HTML do Sangi3D por colagem.

## Falha, mesmo funcionando

- O jardim parecer de maquete quando visto de perto.
- A experiência atual (folhas, mensagens, órbita) quebrar.
- Ficar abaixo de 60 fps em 1080p no perfil alto na RTX 3050. Esta meta ainda não foi medida.

## Caminhos considerados

1. **Estender este repositório (escolhido).** Relevo, lago, céu, perfis e instalador prontos.
2. Jardim com portais para as cenas originais: rápido, mas não é um mundo só.
3. Unreal Engine: maior teto visual, quase nada do código reaproveitado.

## Desenho

**Caminhada.** Segundo modo de câmera ao lado da órbita. WASD ou setas para andar, arrastar
para olhar (o clique continua abrindo as folhas), Shift para andar mais rápido, `C` ou um
botão para alternar. Altura dos olhos 1,6 m sobre `terrainHeight`. Limites: o raio da
clareira (26 m), a água e o tronco. No toque, a primeira entrega mantém só a órbita.

**Quem caminha.** Um estado único e compartilhado com a posição de quem caminha, lido pelos
shaders de planta. Em órbita ele fica desligado.

**Chão.** Detalhe procedural de perto no material do terreno e grama mais densa em volta de
quem caminha.

**Canteiros.** `lib/garden/` com um catálogo de canteiros (posição, raio, espécie) como
fonte única: a grama não nasce dentro deles. Cada espécie gera sua geometria e é desenhada
com instâncias, usando o material de planta existente para ter o mesmo vento e neblina.

**Primeira entrega.** Caminhada, chão de perto e um canteiro à beira do lago com orquídeas,
rosas e hibiscos, com grama que se dobra e pétalas que voam. A ondulação da água ao toque
entra na entrega seguinte.

## Deixado a cargo de quem constrói

Posição exata do canteiro, número de pétalas por perfil, forma das geometrias, desde que o
resultado passe na conferência visual feita pela pessoa dona do projeto.
