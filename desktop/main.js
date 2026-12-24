const { app, BrowserWindow, dialog, Menu, net, protocol, session, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

/**
 * Janela da Árvore das Emoções.
 *
 * O site exportado vem dentro do executavel e e servido por um esquema proprio
 * (`app://arvore`): nada depende de internet nem de porta aberta na maquina.
 */

const ORIGIN = "app://arvore";
const WEB_ROOT = app.isPackaged ? path.join(__dirname, "web") : path.join(__dirname, "..", "out");

const LOG_FILE = path.join(app.getPath("userData"), "registro.txt");
/** existe quando a placa de video caiu na abertura: a proxima vez nao forca nada nela */
const CAUTIOUS_FILE = path.join(app.getPath("userData"), "video-sem-forcar.txt");
const STARTUP_MS = 60_000;
const startedAt = Date.now();

function log(message) {
  try {
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
    fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} ${message}\n`);
  } catch {
    // sem disco para escrever, o programa segue sem registro
  }
}

/** o programa nunca some calado: diz o que houve e onde esta o registro */
function reportFailure(what, detail) {
  log(`${what}: ${detail}`);
  dialog.showErrorBox("Árvore das Emoções", `${what}\n\n${detail}\n\nRegistro: ${LOG_FILE}`);
}

process.on("uncaughtException", (error) => {
  reportFailure("O programa encontrou um erro e vai fechar.", String(error?.stack ?? error));
  app.exit(1);
});

// nada de buscar atualizacao de componentes do Chromium: o programa e offline
app.commandLine.appendSwitch("disable-component-update");

const cautious = fs.existsSync(CAUTIOUS_FILE);
if (!cautious) {
  // notebook com duas placas: pede a dedicada, e nao a embutida no processador
  app.commandLine.appendSwitch("force_high_performance_gpu");
  // placa antiga em lista de bloqueio ainda desenha melhor do que o processador
  app.commandLine.appendSwitch("ignore-gpu-blocklist");
  app.commandLine.appendSwitch("enable-gpu-rasterization");
}

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

/** caminho pedido -> arquivo dentro de WEB_ROOT, ou null se tentar sair dele */
function resolveFile(url) {
  const requested = decodeURIComponent(new URL(url).pathname);
  const file = path.normalize(path.join(WEB_ROOT, requested === "/" ? "index.html" : requested));
  if (!file.startsWith(WEB_ROOT + path.sep)) return null;
  return fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

function serveSite() {
  protocol.handle("app", (request) => {
    const file = resolveFile(request.url);
    return file ? net.fetch(pathToFileURL(file).toString()) : new Response("Não encontrado", { status: 404 });
  });
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 380,
    minHeight: 520,
    backgroundColor: "#0A101B",
    title: "Árvore das Emoções",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });

  // aparece ja, ainda vazia: esperar o primeiro desenho deixaria o programa
  // invisivel justamente quando a placa de video falha
  window.maximize();
  window.webContents.on("did-finish-load", () => log("pagina carregada"));
  window.webContents.on("did-fail-load", (_event, code, description, url, isMainFrame) => {
    if (isMainFrame) reportFailure("A cena não pôde ser carregada.", `${description} (${code}) ${url}`);
  });
  window.webContents.on("render-process-gone", (_event, details) => {
    if (details.reason === "clean-exit") return;
    reportFailure("A cena parou de responder. Feche e abra o programa de novo.", `${details.reason} (${details.exitCode})`);
  });
  window.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || input.key !== "F11") return;
    window.setFullScreen(!window.isFullScreen());
    event.preventDefault();
  });

  // a janela so mostra a arvore; link de fora abre no navegador da pessoa
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(`${ORIGIN}/`)) event.preventDefault();
  });

  void window.loadURL(`${ORIGIN}/`);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const [window] = BrowserWindow.getAllWindows();
    if (!window) return;
    window.show();
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  app.on("child-process-gone", (_event, details) => {
    if (details.reason === "clean-exit") return;
    log(`processo ${details.type} caiu: ${details.reason} (${details.exitCode})`);
    if (details.type !== "GPU" || Date.now() - startedAt > STARTUP_MS) return;
    try {
      fs.writeFileSync(CAUTIOUS_FILE, "Apague este arquivo para voltar a pedir a placa dedicada.\n");
    } catch (error) {
      log(`sem gravar o aviso de video: ${error}`);
    }
  });

  void app.whenReady().then(() => {
    log(`abrindo ${app.getVersion()} ${process.platform} ${process.getSystemVersion()}${cautious ? " sem forcar a placa" : ""}`);
    Menu.setApplicationMenu(null);
    // sem isto o Chromium baixa um dicionario ortografico na primeira abertura
    session.defaultSession.setSpellCheckerEnabled(false);
    session.defaultSession.setPermissionRequestHandler((_contents, permission, allow) => allow(permission === "fullscreen"));
    serveSite();
    createWindow();
  });

  app.on("window-all-closed", () => app.quit());
}
