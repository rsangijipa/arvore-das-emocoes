const { app, BrowserWindow, Menu, net, protocol, session, shell } = require("electron");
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

// notebook com duas placas: pede a dedicada, e nao a embutida no processador
app.commandLine.appendSwitch("force_high_performance_gpu");
// placa antiga em lista de bloqueio ainda desenha melhor do que o processador
app.commandLine.appendSwitch("ignore-gpu-blocklist");
app.commandLine.appendSwitch("enable-gpu-rasterization");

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
    show: false,
    backgroundColor: "#0A101B",
    title: "Árvore das Emoções",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });

  window.once("ready-to-show", () => {
    window.maximize();
    window.show();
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
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    // sem isto o Chromium baixa um dicionario ortografico na primeira abertura
    session.defaultSession.setSpellCheckerEnabled(false);
    session.defaultSession.setPermissionRequestHandler((_contents, permission, allow) => allow(permission === "fullscreen"));
    serveSite();
    createWindow();
  });

  app.on("window-all-closed", () => app.quit());
}
