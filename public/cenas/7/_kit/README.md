# S3D Kit — camada comum das Cenas 3D

Script clássico (`s3d-kit.js` + `s3d-kit.css`), sem dependências. Derivado do piloto S3D-117 (01-folha-em-contraluz).

Fornece: tutorial pulável e lembrado, Diário de campo (metas opcionais, sem placar/tempo), toast, foto PNG local
(cópia síncrona do canvas), qualidade LOW/BALANCED/HIGH/AUTO, pausa arbitrada (usuário × host `sangi:pause` × aba oculta),
tela de erro com "Tentar novamente", storage seguro (`sangi.<id>.v1`), estatísticas de frame e hook `window.__S3D__`.

Opções: `noQuality`/`noPhoto` (cena já tem os seus), `side: 'left'`, `top`, `below: '<seletor>'` (posiciona abaixo de um elemento).

QA de layout: no console da cena, `await import('../_kit/qa-overlap.js').then(m => m.default())`.

Observação: `Sistema/shared/sangi-bridge.js` aceita `postMessage` de qualquer origem; não foi alterado (arquivo compartilhado).
