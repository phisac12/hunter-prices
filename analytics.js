// Firebase Analytics (GA4) com consentimento prévio (RGPD / ePrivacy).
// Só é incluído no site se o build tiver FIREBASE_CONFIG. Nada do Firebase é carregado antes de o utilizador aceitar.
(() => {
  const cfg = window.__FB;
  if (!cfg) return;
  const KEY = "consent-analytics";           // "granted" | "denied"
  const SDK = "https://www.gstatic.com/firebasejs/11.0.2/";
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };

  let fb = null; const queue = [];
  // Eventos: ficam em fila até o Analytics estar carregado; sem consentimento são descartados.
  window.track = (name, params = {}) => { if (get() !== "granted") return; fb ? fb(name, params) : queue.push([name, params]); };

  async function start() {
    if (fb || get() !== "granted") return;
    try {
      const [{ initializeApp }, { getAnalytics, logEvent }] = await Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-analytics.js")]);
      const analytics = getAnalytics(initializeApp(cfg));
      fb = (n, p) => logEvent(analytics, n, p);
      queue.splice(0).forEach(([n, p]) => fb(n, p));
    } catch (e) { /* bloqueado por extensão ou rede: o site continua a funcionar */ }
  }

  function banner() {
    document.getElementById("consent")?.remove();
    const b = document.createElement("div");
    b.id = "consent"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "Cookies e estatísticas");
    b.innerHTML = `<p>Usamos o Google Analytics (via Firebase) para perceber como o site é usado e melhorá-lo. Só o ativamos se aceitares. Podes mudar de ideias quando quiseres. <a href="/cookies/">Saber mais</a></p>
<div><button type="button" data-v="denied">Recusar</button><button type="button" data-v="granted">Aceitar</button></div>`;
    b.addEventListener("click", e => {
      const v = e.target.dataset?.v; if (!v) return;
      set(v); b.remove();
      if (v === "granted") { start(); track("page_view", { page_location: location.href, page_title: document.title }); }
    });
    document.body.append(b);
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("consentBtn")?.addEventListener("click", banner);
    if (get() === null) banner(); else start();
  });

  // Eventos de negócio (sem dados pessoais).
  document.addEventListener("click", e => {
    const a = e.target.closest?.("a[rel~=sponsored]");
    if (a) { let host = ""; try { host = new URL(a.href).hostname; } catch (x) {} track("click_store", { destination: host, page_path: location.pathname }); return; }
    const c = e.target.closest?.("[data-cmp]");
    if (c) track("compare_toggle", { item: c.dataset.cmp });
  });
  document.addEventListener("change", e => { if (e.target.matches?.("#q, .search input")) track("search", { search_term_length: (e.target.value || "").length }); });
})();
