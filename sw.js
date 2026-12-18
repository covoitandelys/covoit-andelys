// Covoit' Andelys – service worker : notifications + installation
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {}); // nécessaire pour que l'appli soit installable (pas de cache : toujours la dernière version)

// Quel écran ouvrir selon le titre de la notification (même règle que notif_go côté serveur)
function goUrl(t){ t=String(t||''); let m;
  if(/^\s*☀️ À traiter/.test(t)) return './?go=todo';
  if(/^\s*🌟/.test(t)) return './?go=admin';
  if((m=/quelqu['’]un cherche (.+?) → (.+)$/i.exec(t))) return './?p=1&n=1&de='+encodeURIComponent(m[1].trim())+'&vers='+encodeURIComponent(m[2].trim());
  if((m=/^\s*🔔 Nouveau : (.+?) → (.+)$/.exec(t))) return './?de='+encodeURIComponent(m[1].trim())+'&vers='+encodeURIComponent(m[2].trim());
  if(/^\s*🔁 Ta série/.test(t)) return './?go=mestrajets';
  if(/relancer/i.test(t)) return './?admin=dem';
  if(/t['’]écrit/i.test(t)) return './?go=admin';
  if(/message|^\s*💬/i.test(t)) return /équipe/i.test(t)?'./?go=equipe':'./?go=msg';
  if(/nouvelle demande|demande de réservation|en attente|attend ta réponse/i.test(t)) return './?go=demandes';
  if(/demande acceptée|non retenue|refus/i.test(t)) return './?go=resa';
  if(/alerte|nouveau trajet|correspond/i.test(t)) return './?go=chercher';
  if(/badge|vérifi/i.test(t)) return './?go=badge';
  if(/départ|annul|paiement|trajet|réservation/i.test(t)) return './?go=mine';
  return './'; }
// Un lien vers la page d'accueil ne compte pas : on choisit le bon écran d'après le titre
function pick(u,t){ u=String(u||''); return (!u || /^(\.?\/?|https?:\/\/[^/]+\/?)$/.test(u)) ? goUrl(t) : u; }
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  const title = d.title || "Covoit' Andelys", body = d.body || 'Tu as du nouveau dans l\'appli';
  const txt = (title + ' ' + body).toLowerCase();
  // Demandes et réponses de réservation : vibration plus marquée ; une demande reste affichée jusqu'à ce qu'on l'ouvre
  const resa = !!d.urgent || /demande|réserv|accept|refus|annul/.test(txt);
  const ask = !!d.urgent || /demande/.test(txt);
  // même titre + même texte = même étiquette : un doublon remplace la 1re notification au lieu d'en afficher une 2e
  const opts = {
    body, icon: 'icon-192.png', badge: 'badge-96.png', tag: d.tag || ('m:' + title + '|' + body).slice(0, 200),
    renotify: resa, vibrate: resa ? [300, 120, 300, 120, 300] : [200], requireInteraction: ask, timestamp: Date.now(),
    actions: ask ? [{ action: 'open', title: '👀 Voir la demande' }] : [],
    data: { url: pick(d.url, title) }, // ouvre directement le bon écran (même règle que les e-mails)
  };
  const badge = (self.navigator && self.navigator.setAppBadge) ? self.navigator.setAppBadge().catch(() => {}) : null; // pastille sur l'icône
  e.waitUntil(Promise.all([self.registration.showNotification(title, opts), badge]));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(pick(e.notification.data && e.notification.data.url, e.notification.title), self.location.href).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(self.registration.scope)) { c.postMessage({ go: url }); return c.focus(); } // l'appli déjà ouverte va elle-même au bon écran
    return self.clients.openWindow(url);
  }));
});
