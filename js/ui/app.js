"use strict";
const Core = window.MarketplaceCore;
const Utils = window.MarketplaceUtils;
const STORAGE_KEY = "marketplace-generator-v1";
const defaultMarket = market => Core.applyProfile(
  { ...market, commission: 0, fixedFee: 0, tax: 0, advertising: 0, otherExpenses: 0, confirmed: false, active: true },
  market.profile
);
let state = { products: [], markets: Core.MARKETPLACES.map(defaultMarket), results: [] };

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const money = value => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
const percent = value => new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(value);
const escapeHtml = value => Utils ? Utils.escapeHtml(value) : String(value ?? "").replace(/[&<>'"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[c]));

// No-op shims for callers (e.g. accounts.js) that previously triggered legacy generator renders
function renderProducts() {}
function renderSettings() {}
function renderResults() {}
function updateProductMarginUnit() {}

function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2600);
}

function save() {
  AppStorage.set(STORAGE_KEY, JSON.stringify({ products: state.products, markets: state.markets }));
}

function load() {
  try {
    const store = Utils?.getStorage() || window.LocalDatabase?.storage || localStorage;
    const saved = JSON.parse(store.getItem(STORAGE_KEY));
    if (saved?.products && saved?.markets) {
      saved.products = saved.products.map(p => ({
        ...p,
        variations: Array.isArray(p.variations) ? p.variations : [],
        marginType: p.marginType === "reais" ? "reais" : "percentage"
      }));
      saved.markets = Core.MARKETPLACES.map(base => {
        const old = saved.markets.find(m => m.id === base.id) || {};
        const profile = old.profile || ((Core.number(old.commission) || Core.number(old.fixedFee)) ? "custom" : base.profile);
        return Core.applyProfile(
          { ...defaultMarket(base), ...old, profile, advertising: old.advertising ?? old.campaign ?? 0, otherExpenses: old.otherExpenses ?? 0 },
          profile
        );
      });
      state = { ...state, ...saved };
    }
  } catch (_) {
    AppStorage.status("Não foi possível ler os dados salvos. Restaure um backup.", true);
  }
}

function showPanel(name) {
  if (window.ClientDashboard && !window.ClientDashboard.routing && !["overview", "settings", "analyst", "monthly", "mass-pricing"].includes(name)) {
    return window.ClientDashboard.openTool(name);
  }
  const steps = $$(".step");
  const selected = steps.find(s => s.dataset.panel === name);
  if (!selected) return;
  $("#currentTool").textContent = selected.querySelector("span").firstChild.textContent.trim();
  steps.forEach(s => {
    const isCurrent = s === selected;
    s.classList.toggle("active", isCurrent);
    if (isCurrent) s.setAttribute("aria-current", "page");
    else s.removeAttribute("aria-current");
  });
  try {
    (Utils?.getStorage() || window.LocalDatabase?.storage || localStorage).setItem("marketplace.lastTool", name);
  } catch (_) {}
  $$(".panel").forEach(p => p.classList.toggle("active", p.id === `panel-${name}`));
  window.dispatchEvent(new CustomEvent("workspace-panel-changed", { detail: name }));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function copy(text, message = "Copiado!") {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch (_) {
    toast("Não foi possível copiar automaticamente.");
  }
}

async function exportBackup(options = {}) {
  window.WorkspaceSession?.prepareClose?.();
  if (window.LocalDatabase && !options.emergency) {
    try {
      await window.LocalDatabase.flush();
    } catch (_) {
      return toast("Gravação pendente. Use o backup de emergência em Banco local.");
    }
  }
  const backup = {
    application: "Calculadora Marketplace Gratuita",
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    ratesReviewedAt: "2026-08-13",
    data: { products: state.products, markets: state.markets, settings: AppStorage.extras() }
  };
  const dateStr = Utils ? Utils.localIsoDate() : new Date().toISOString().slice(0, 10);
  if (window.JSZip) {
    const zip = new JSZip();
    zip.file("backup.json", JSON.stringify(backup));
    const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
    const blob = new Blob([bytes], { type: "application/zip" });
    if (Utils) Utils.downloadBlob(blob, `backup_marketplace_${dateStr}.zip`);
    else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `backup_marketplace_${dateStr}.zip`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    toast("Backup compactado baixado.");
  } else {
    const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
    if (Utils) Utils.downloadBlob(blob, "backup_marketplace.json");
  }
}

async function restoreBackup(file) {
  if (!file) return;
  if (file.size > 100 * 1024 * 1024) return toast("O arquivo de backup excede 100 MB.");
  try {
    let content;
    if (/\.zip$/i.test(file.name || "")) {
      const zip = await JSZip.loadAsync(await file.arrayBuffer(), { checkCRC32: true });
      if (!zip.file("backup.json")) throw Error("Backup ZIP sem backup.json.");
      content = await zip.file("backup.json").async("string");
    } else {
      content = await file.text();
    }
    if (content.length > 200 * 1024 * 1024) throw Error("Conteúdo do backup excede 200 MB.");
    const parsed = JSON.parse(content);
    const data = parsed?.data || parsed;
    if (parsed.schemaVersion && ![1, 2].includes(parsed.schemaVersion)) throw new Error("Versão de backup não suportada");
    if (data.settings && (typeof data.settings !== "object" || Array.isArray(data.settings))) throw new Error("Configurações inválidas");
    if (data.products?.some(p => !p || typeof p !== "object" || Array.isArray(p))) throw new Error("Produto inválido");
    if (!Array.isArray(data?.products) || !Array.isArray(data?.markets)) throw new Error("estrutura inválida");
    if (data.settings) AppStorage.validate(data.settings);
    if (!confirm(`Restaurar ${data.products.length} produto${data.products.length === 1 ? "" : "s"}? Os dados atuais serão substituídos.`)) return;
    const products = data.products.map((product, index) => ({
      ...product,
      id: product.id || `restored-${Date.now()}-${index}`,
      marginType: product.marginType === "reais" ? "reais" : "percentage"
    }));
    const markets = Core.MARKETPLACES.map(base => {
      const restored = data.markets.find(item => item?.id === base.id) || {};
      const profile = restored.profile || base.profile;
      return Core.applyProfile(
        { ...defaultMarket(base), ...restored, profile, advertising: restored.advertising ?? restored.campaign ?? 0, otherExpenses: restored.otherExpenses ?? 0 },
        profile
      );
    });
    await AppStorage.restore({ products, markets }, data.settings || {});
    state = { products, markets, results: [] };
    window.dispatchEvent(new Event("backup-restored"));
    showPanel("overview");
    toast("Backup restaurado com sucesso.");
  } catch (error) {
    toast(`Não foi possível restaurar: ${error.message}`);
  }
}

$$(".step").forEach(s => s.addEventListener("click", () => showPanel(s.dataset.panel)));
$("#exportBackup")?.addEventListener("click", exportBackup);
$("#restoreBackupButton")?.addEventListener("click", () => $("#restoreBackupFile")?.click());
$("#restoreBackupFile")?.addEventListener("change", async event => {
  await restoreBackup(event.target.files[0]);
  event.target.value = "";
});

load();

let lastTool = "overview";
try {
  lastTool = (Utils?.getStorage() || window.LocalDatabase?.storage || localStorage).getItem("marketplace.lastTool") || lastTool;
} catch (_) {}
showPanel($$(".step").some(s => s.dataset.panel === lastTool) ? lastTool : "overview");
