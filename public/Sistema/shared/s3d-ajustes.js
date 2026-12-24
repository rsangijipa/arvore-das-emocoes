/**
 * Ajustes comuns a todos os apps. Carregar como primeiro script do <head>.
 * - escolhe o nível gráfico (leve/medio/alto/ultra) pelo aparelho e desce se os quadros caírem
 * - suspende áudio e mídia quando a aba fica oculta (o requestAnimationFrame o navegador já pausa)
 * - avisa se o WebGL faltar ou o contexto 3D for perdido
 * - dá rótulo acessível ao canvas 3D
 * - deixa texturas nítidas em ângulo (anisotropia) e partículas redondas e suaves
 * - expõe window.S3D (qualidade, som, cena limpa, ajuda) para o menu único do player (/ver)
 */
(function () {
  'use strict';
  if (window.__S3D_AJUSTES__) return;
  window.__S3D_AJUSTES__ = true;

  // Nível gráfico: leve, medio, alto ou ultra. As cenas leem window.S3D.nivel ao carregar.
  // Celular nunca passa de medio; PC com placa dedicada começa em ultra, com vídeo integrado em medio.
  var NIVEIS = ['leve', 'medio', 'alto', 'ultra'];
  var coarse = !!window.matchMedia && matchMedia('(pointer: coarse)').matches;
  function gpuName() {
    try {
      var saved = sessionStorage.getItem('s3d:gpu');
      if (saved !== null) return saved;
      var gl = document.createElement('canvas').getContext('webgl');
      if (!gl) return '';
      var info = gl.getExtension('WEBGL_debug_renderer_info');
      var name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      sessionStorage.setItem('s3d:gpu', name);
      return name;
    } catch (_) { return ''; }
  }
  function detect() {
    var gpu = gpuName(), memory = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
    if (/SwiftShader|llvmpipe|Basic Render/i.test(gpu)) return 'leve';
    if (coarse && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
      var weak = memory <= 3 || cores <= 4 || /Mali-(4|T|G3|G5[12])|Adreno \(TM\) [3-5]\d\d|PowerVR/i.test(gpu);
      return weak ? 'leve' : 'medio';
    }
    if (/NVIDIA|GeForce|Quadro|Radeon (RX|Pro)|Arc\(TM\) [AB]\d/i.test(gpu)) return 'ultra';
    if (/Intel|UHD|Iris|Radeon(\(TM\))? Graphics/i.test(gpu)) return 'medio';
    return 'alto';
  }

  var QUALITY_KEY = 's3d:qualidade';
  var LEVEL_KEY = 's3d:nivel:' + location.pathname;
  var quality = 'auto', lowered = null;
  try { quality = localStorage.getItem(QUALITY_KEY) || 'auto'; lowered = localStorage.getItem(LEVEL_KEY); } catch (_) {}
  var detected = detect();
  // Escolha no menu do player (leve ou alta) vale mais que a automática; ?nivel= serve para testes.
  var forced = (/[?&]nivel=(leve|medio|alto|ultra)\b/.exec(location.search) || [])[1];
  var nivel = forced || (quality === 'leve' ? 'leve' : quality === 'alta' ? (detected === 'ultra' ? 'ultra' : 'alto')
    : NIVEIS.indexOf(lowered) >= 0 && NIVEIS.indexOf(lowered) < NIVEIS.indexOf(detected) ? lowered : detected);

  var heavy = /laboratorio-da-chama|02-folhagem|45-cartografia|43-engrenagem|colmeia-transparente\/(index\.html)?$/.test(decodeURIComponent(location.pathname));
  var fillBound = /36-jardim-de-orquideas|53-cidade-de-cera|15-poca-pos-chuva|13-ipe-rosa|13-cosmos-e-hesperiidae|colmeia-transparente/.test(decodeURIComponent(location.pathname));
  var native = window.devicePixelRatio || 1;
  function ratio() {
    var value = nivel === 'leve' ? Math.min(native, 1) : nivel === 'medio' ? Math.min(native, 1.4)
      : nivel === 'alto' ? Math.min(native, 2) : Math.min(Math.max(native, 1.5), 2);
    if (heavy && nivel !== 'ultra') value *= 0.7;
    if (fillBound && coarse) value = Math.min(value, 1.4);
    return value;
  }
  var dpr = ratio();
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: function () { return dpr; } });

  // Modo automático: abaixo de 28 quadros por segundo em duas medições seguidas, desce um nível.
  // Resolução é reaplicada no resize; o restante da cena vale na próxima abertura.
  if (quality === 'auto' && !forced) window.addEventListener('load', function () {
    var frames = 0, start = 0, slow = 0;
    function tick(now) {
      if (document.hidden) { start = 0; return requestAnimationFrame(tick); }
      if (!start) { start = now; frames = 0; }
      frames++;
      if (now - start >= 3000) {
        slow = frames * 1000 / (now - start) < 28 ? slow + 1 : 0;
        start = 0;
        if (slow >= 2 && nivel !== 'leve') {
          slow = 0;
          nivel = NIVEIS[NIVEIS.indexOf(nivel) - 1];
          try { localStorage.setItem(LEVEL_KEY, nivel); } catch (_) {}
          dpr = ratio();
          if (window.S3D) window.S3D.nivel = nivel;
          window.dispatchEvent(new CustomEvent('s3d:nivel', { detail: nivel }));
          window.dispatchEvent(new Event('resize'));
        }
      }
      requestAnimationFrame(tick);
    }
    setTimeout(function () { requestAnimationFrame(tick); }, 4000);
  });

  // Vale para qualquer versão do Three.js, inclusive embutida no pacote do app, porque age no WebGL.
  // Texturas: filtro anisotrópico em todas as que têm mipmap (chão, casca e madeira ficam nítidos em ângulo).
  // Partículas: pontos sem textura são quadrados no WebGL; viram discos de borda suave.
  [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach(function (Context) {
    if (!Context) return;
    var proto = Context.prototype, mipmap = proto.generateMipmap, source = proto.shaderSource;
    proto.generateMipmap = function (target) {
      mipmap.call(this, target);
      if (target !== this.TEXTURE_2D || nivel === 'leve') return;
      if (this.__s3dAniso === undefined) {
        var ext = this.getExtension('EXT_texture_filter_anisotropic');
        this.__s3dAniso = ext ? { key: ext.TEXTURE_MAX_ANISOTROPY_EXT, max: Math.min(coarse ? 4 : nivel === 'ultra' ? 16 : 8, this.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) } : null;
      }
      var a = this.__s3dAniso;
      if (a && this.getTexParameter(target, a.key) < a.max) this.texParameterf(target, a.key, a.max);
    };
    proto.shaderSource = function (shader, text) {
      if (/#define SHADER_(NAME|TYPE) PointsMaterial/.test(text) && text.indexOf('gl_FragColor') >= 0 && !/#define USE_(ALPHA)?MAP\b/.test(text)) {
        var end = text.lastIndexOf('}');
        text = text.slice(0, end) + '\nfloat s3dD = length(gl_PointCoord - vec2(0.5));\nif (s3dD > 0.5) discard;\ngl_FragColor.a *= smoothstep(0.5, 0.2, s3dD);\n' + text.slice(end);
      }
      return source.call(this, shader, text);
    };
  });

  var contexts = [];
  var muted = false;
  ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
    var Native = window[name];
    if (!Native) return;
    window[name] = class extends Native { constructor(options) { super(options); contexts.push(this); if (muted) super.suspend(); }
      resume() { return muted ? Promise.resolve() : super.resume(); } };
  });
  var paused = [];
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      contexts.forEach(function (c) { if (c.state === 'running') { c.suspend(); paused.push(c); } });
      document.querySelectorAll('audio,video').forEach(function (m) { if (!m.paused) { m.pause(); paused.push(m); } });
    } else {
      paused.splice(0).forEach(function (p) {
        var r = p.resume ? p.resume() : p.play();
        if (r && r.catch) r.catch(function () {});
      });
    }
  });

  var notice;
  function show(text) {
    if (notice || !document.body) return;
    notice = document.createElement('div');
    notice.setAttribute('role', 'alert');
    notice.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;max-width:min(360px,90vw);padding:20px;border-radius:14px;background:#14121c;color:#f4f2fa;font:15px/1.5 system-ui,sans-serif;text-align:center;box-shadow:0 12px 40px #0008';
    var p = document.createElement('p');
    p.textContent = text;
    p.style.margin = '0 0 14px';
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Recarregar';
    button.style.cssText = 'padding:10px 20px;border:0;border-radius:999px;background:#f4f2fa;color:#14121c;font:600 14px system-ui,sans-serif;cursor:pointer';
    button.onclick = function () { location.reload(); };
    notice.append(p, button);
    document.body.append(notice);
  }
  function hide() { if (notice) { notice.remove(); notice = null; } }

  // Só o canvas principal interessa: miniaturas e testes de suporte perdem o contexto de propósito.
  function main(canvas) {
    var r = canvas.getBoundingClientRect();
    return canvas.isConnected && r.width * r.height > innerWidth * innerHeight * 0.4;
  }
  var leaving = false;
  window.addEventListener('pagehide', function () { leaving = true; });
  window.addEventListener('webglcontextlost', function (e) {
    var canvas = e.target;
    if (!main(canvas)) return;
    setTimeout(function () {
      var gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!leaving && main(canvas) && gl && gl.isContextLost()) show('A cena 3D foi interrompida pelo sistema gráfico.');
    }, 2500);
  }, true);
  window.addEventListener('webglcontextrestored', hide, true);

  function label() {
    var title = document.title.split(/\s+[—|·]\s+/)[0].trim();
    document.querySelectorAll('canvas:not([aria-label]):not([aria-hidden]):not([role])').forEach(function (c) {
      if (c.width < 100 || c.height < 100) return;
      c.setAttribute('role', 'img');
      c.setAttribute('aria-label', 'Cena 3D: ' + (title || 'ambiente interativo'));
    });
  }

  // Ajustes por app, escolhidos por um trecho do endereço.
  var path = decodeURIComponent(location.pathname);
  function pick(table) {
    for (var key in table) if (path.indexOf(key) >= 0) return table[key];
    return null;
  }
  var orbit = 'Arraste para girar. Use a roda do mouse ou dois dedos para aproximar.';
  var help = pick({
    'casa-de-barro': orbit + ' Os botões do painel trocam a vista, a etapa de construção e a luz.',
    'laboratorio-da-chama': orbit + ' Os botões de baixo mudam a visão da chama, sopram, apagam e reacendem.',
    '52-vitoria-regia': orbit + ' Teclas: setas giram, + e − aproximam, 1 a 5 trocam a vista, R reinicia.',
    'jardim-de-areia': orbit + ' Escolha Rastelo, Pedra ou Câmera na barra de baixo. Z desfaz.',
    '14-passarela': orbit + ' Os botões de baixo trocam o modo de passeio e a luz.',
    '55-germinacao': orbit + ' Espaço pausa o crescimento; o controle de dias avança ou volta.',
    '33-arvore-fractal': orbit + ' Ajuste a semente e a espécie no painel. R reinicia o crescimento.',
    '37-atelie-de-aquarela': 'Escolha pincel e pigmento e arraste sobre o papel para pintar. O modo Orbitar gira a folha.',
    '38-deserto': orbit + ' Teclas 1 a 4 trocam o clima.'
  });
  var panel = pick({
    '34-lago-das-vitorias': { click: '#btn-panel-toggle' },
    '35-universo-dentro': { click: '#btn-toggle-panel' },
    '37-atelie-de-aquarela': { hide: 'aside.panel-left, aside.panel-right' }
  });
  var smallButtons = pick({ 'chuva-na-janela': true, 'lago-3d-interativo': true, 'a-prensa-de-gravuras': true });

  // Dentro do player do launcher o menu é o dele; aqui só ficam as funções.
  var embedded = false;
  try { embedded = window.parent !== window && /^\/ver(\.html)?$/.test(window.parent.location.pathname); } catch (_) {}

  function mainCanvas() {
    var list = Array.prototype.filter.call(document.querySelectorAll('canvas'), main);
    return list.sort(function (a, b) { return b.width * b.height - a.width * a.height; })[0] || null;
  }
  // Cena limpa: esconde tudo que não é o canvas nem o contém, e devolve depois.
  function clean(on) {
    document.querySelectorAll('[data-s3d-oculto]').forEach(function (el) { el.removeAttribute('data-s3d-oculto'); });
    var canvas = mainCanvas();
    if (!on || !canvas) return false;
    if (!document.getElementById('s3d-limpo')) {
      var css = document.createElement('style');
      css.id = 's3d-limpo';
      css.textContent = '[data-s3d-oculto],[data-s3d-oculto] *{visibility:hidden!important}';
      document.head.append(css);
    }
    for (var node = canvas; node !== document.body && node.parentElement; node = node.parentElement) {
      Array.prototype.forEach.call(node.parentElement.children, function (el) {
        if (el !== node && !/^(CANVAS|SCRIPT|STYLE)$/.test(el.tagName)) el.setAttribute('data-s3d-oculto', '');
      });
    }
    return true;
  }
  window.S3D = {
    nivel: nivel,
    help: function () { return help || orbit; },
    quality: function (value) {
      if (!value) return quality;
      try { localStorage.setItem(QUALITY_KEY, value); } catch (_) {}
      location.reload();
    },
    canClean: function () { return !!mainCanvas(); },
    clean: clean,
    mute: function (value) {
      muted = value;
      contexts.forEach(function (c) { if (c.state !== 'closed') { if (muted) c.suspend(); else c.resume(); } });
      document.querySelectorAll('audio,video').forEach(function (m) { m.muted = muted; });
    }
  };

  function floating(text, label, top) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.setAttribute('aria-label', label);
    b.style.cssText = 'position:fixed;right:10px;top:' + top + ';z-index:2147483646;min-width:40px;height:40px;padding:0 12px;border:1px solid #ffffff44;border-radius:999px;background:#14121ccc;color:#fff;font:600 15px system-ui,sans-serif;cursor:pointer';
    document.body.append(b);
    return b;
  }

  function addHelp() {
    var box = document.createElement('div');
    box.hidden = true;
    box.id = 's3d-ajuda';
    box.textContent = help;
    box.style.cssText = 'position:fixed;right:58px;top:35%;z-index:2147483646;max-width:min(300px,calc(100vw - 70px));padding:14px 16px;border-radius:12px;background:#14121cf2;color:#f4f2fa;font:14px/1.5 system-ui,sans-serif';
    var b = floating('?', 'Como explorar', '45%');
    b.setAttribute('aria-controls', box.id);
    b.setAttribute('aria-expanded', 'false');
    function toggle(open) { box.hidden = !open; b.setAttribute('aria-expanded', String(open)); }
    b.onclick = function () { toggle(box.hidden); };
    addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
    document.body.append(box);
  }

  // No celular, começa com o painel recolhido para a cena aparecer.
  function collapsePanel(tries) {
    if (!matchMedia('(max-width: 600px)').matches) return;
    if (panel.click) {
      // o app pode montar o painel depois: tenta de novo por até 15 s
      var button = document.querySelector(panel.click);
      if (button && button.getBoundingClientRect().width) button.click();
      else if (tries > 0) setTimeout(function () { collapsePanel(tries - 1); }, 1000);
      return;
    }
    var items = document.querySelectorAll(panel.hide);
    if (!items.length) return;
    var b = floating('Painel', 'Mostrar ou ocultar painel', '52%');
    var open = true;
    function set(value) {
      open = value;
      items.forEach(function (el) { el.style.visibility = open ? '' : 'hidden'; });
      b.setAttribute('aria-expanded', String(open));
    }
    b.onclick = function () { set(!open); };
    set(false);
  }

  if (smallButtons) {
    var style = document.createElement('style');
    style.textContent = '@media (max-width:600px),(pointer:coarse){button,[role=button],select{min-width:32px;min-height:32px}input[type=range]{min-height:32px}}';
    document.head.append(style);
  }
  addEventListener('load', function () {
    if (help && !embedded) addHelp();
    if (panel) setTimeout(function () { collapsePanel(14); }, 1500);
  });

  // No celular, barras de botões espremidas sobrepõem os textos: a linha passa a rolar na horizontal.
  function fitBars() {
    if (!matchMedia('(max-width: 600px)').matches) return;
    document.querySelectorAll('button, [role=tab]').forEach(function (b) {
      if (b.scrollWidth <= b.clientWidth + 3 || !b.clientWidth) return;
      var bar = b.parentElement, css = getComputedStyle(bar);
      if (css.display.indexOf('flex') < 0 || css.flexDirection !== 'row' || css.flexWrap !== 'nowrap') return;
      Array.prototype.forEach.call(bar.children, function (el) { el.style.flexShrink = '0'; el.style.minWidth = 'max-content'; });
      bar.style.overflowX = 'auto';
      bar.style.justifyContent = 'flex-start';
      bar.style.maxWidth = 'calc(100vw - 16px)';
      bar.style.scrollbarWidth = 'none';
    });
  }
  addEventListener('load', function () { [500, 2500, 7000].forEach(function (ms) { setTimeout(fitBars, ms); }); });
  addEventListener('resize', function () { setTimeout(fitBars, 200); });
  addEventListener('click', function () { setTimeout(fitBars, 300); }, true);

  function ready() {
    var probe = document.createElement('canvas');
    var gl = window.WebGLRenderingContext && (probe.getContext('webgl2') || probe.getContext('webgl'));
    if (!gl) show('Este navegador não conseguiu iniciar o WebGL, necessário para a cena 3D. Ative a aceleração de hardware ou use outro navegador.');
    else { var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
    label();
    [1500, 5000, 10000].forEach(function (ms) { setTimeout(label, ms); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
})();
