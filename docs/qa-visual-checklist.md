# Checklist visual de QA

Rodar antes de demos e releases. Use `?qualidade=ultra|alta|media|leve` para fixar o perfil e `?semente=N` para repetir a mesma árvore.

## Geração da árvore

- Recarregar a página três vezes: a árvore deve ser **diferente** a cada vez.
- Nenhum galho é mais grosso que o galho (ou tronco) que o sustenta.
- Nenhuma "vara pelada": todo raminho fino termina com folhas.
- A base do tronco encosta no chão — sem flutuar nem afundar.
- Nenhum tubo oco visível nas pontas de galho ou no topo do tronco.
- Trocar o perfil de qualidade não muda a silhueta, apenas a tesselação.
- A copa é arredondada e cobre os galhos; nenhum ramo comprido e careca escapa dela.
- A casca tem fissuras verticais, sem anel escuro nem emenda ao redor do tronco.

## Iluminação e paisagem

- Girar 360°: a árvore continua legível em qualquer ângulo, inclusive contra o sol.
- A copa nunca fecha em preto (sinal de acne de sombra).
- A sombra da árvore aponta para o lado oposto ao sol visível no céu.
- Alternar Manhã, Dia, Tarde e Noite: tudo muda junto, sem salto nem quadro preto.
- Céu e nuvens não mostram costura ao completar a volta.
- Árvores distantes não têm contorno claro nem escuro ao redor da copa.
- Capim, pedras, flores, cogumelos e arbustos tocam o chão, sem flutuar.
- A borda do campo de capim some aos poucos, sem linha visível.
- O lago espelha margem, cabana, balões e céu, e o reflexo acompanha a câmera.
- Nada nasce em cima da trilha nem dentro da cabana.
- Tronco caído, banco e cabana assentam no chão, com sombra de contato.
- Ao entardecer e à noite acendem lampião, janelas da cabana e balões; de dia ficam apagados.
- Com o sol baixo de frente, os feixes de luz somem em vez de virar riscos brilhantes.
- A cachoeira aparece inteira no penhasco, sem pedaços engolidos pela montanha.

## Vida na cena

- De dia: pássaros longe da copa, borboletas perto das flores, pólen contra a luz.
- À noite: vagalumes no lugar deles, com pulso lento e fora de sincronia.
- Com uma mensagem aberta, bichos e partículas se recolhem.
- Modo Calmo reduz o movimento; modo Mínimo deixa a cena parada e sem animais.
- Cisnes nadam sem atravessar píer nem barco.

## Folhas com mensagem

- Contar 10 folhas douradas maiores, com halo pulsante, em qualquer semente.
- Passar o cursor: a folha cresce, clareia e o cursor vira `pointer`.
- Clicar: a folha **se solta**, rodopia e voa até a frente da câmera.
- A folha 3D se dissolve e o cartão SVG assume, sem salto de tamanho.
- A mensagem aparece legível sobre a folha, com fundo mais escuro.
- Folhas diferentes trazem fonte, cor, contorno e nervuras diferentes; o contraste do texto é o mesmo em todas.
- Reabrir a mesma mensagem (ou um favorito) mostra a mesma folha.
- Fechar: a folha volta para a copa, agora em tom apagado (lida).
- Clicar em "Outra folha": uma folha ainda não lida é sorteada.
- Abrir um favorito, fechar e abrir de novo: "Outra folha" continua ativa.

## Carregamento e gráficos

- A barra de carregamento sobe sem voltar atrás e a árvore da tela cresce junto.
- Ao sair o carregamento, a cena já está completa: nada aparece depois.
- Trocar a qualidade no menu Gráficos: a copa, os arbustos e as folhas no chão continuam verdes (preto = textura descartada em uso).
- Resolução, limite de quadros e contador valem na hora, sem carregar de novo.
- O menu mostra o nome da placa de vídeo e avisa quando o desenho está no processador.
- Montanhas: rocha com relevo e neve nos patamares, sem quadriculado nem chiado ao girar a câmera.
- Seixos na margem do lago e capim até o bosque.

## Interface

- `Escape` fecha o painel de mensagem, a gaveta de favoritas e o menu Gráficos.
- Anel de foco visível em todos os botões e chips.
- O retorno de "guardada/removida" é anunciado por `aria-live`.
- Tabular a partir do topo alcança as 10 folhas (lista fora da tela).
- Chips de tema rolam na horizontal sem quebrar linha.
- Textos usam acentuação correta em toda a interface e no catálogo.
- Nomes de tema e tom aparecem como rótulo ("Autocuidado"), nunca como slug.

## Mobile (390x844 / 375x812)

- Em retrato a copa inteira cabe na tela; girar o aparelho recompõe a distância.
- A folha pousa em retrato e o cartão SVG acompanha a orientação.
- Os botões de ação respeitam a `safe-area` inferior.
- O gesto de girar a cena funciona sem brigar com o scroll da página.

## Movimento reduzido

- Com `prefers-reduced-motion`, o voo da folha encurta e o vento diminui.
- A rotação automática da câmera fica desligada.
- Animais, folhas caindo e partículas não aparecem.
