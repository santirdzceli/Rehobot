/* Demos de Rehobot
 *
 * CONFIGURACIÓN: pegá acá la "Chat URL" del nodo "Chat de prueba" de n8n
 * (workflow activado). Termina en /chat. Ejemplo:
 * https://n8n-zsul.srv2060467.hstgr.cloud/webhook/xxxxxxxx-xxxx/chat
 *
 * Para probar otra URL sin tocar el archivo: demos.html?chat=URL
 */
const LIVE_CHAT_URL = 'https://n8n-zsul.srv2060467.hstgr.cloud/webhook/8856bf9c-ffdb-4d9d-b259-b6503cc06932/chat';

const WHATSAPP = 'https://wa.me/5493513456198?text=Hola%20Santiago%2C%20vi%20las%20demos%20y%20quiero%20saber%20m%C3%A1s';
const GREETING = 'Hola! 👋 Soy el asistente de Rehobot.\nEn qué te puedo ayudar?';

const SCRIPTS = {
  autos: [
    ['out', 'Hola, sigue disponible el Corolla 2019?'],
    ['in', 'Hola! Sí, el *Toyota Corolla XEi 2019* sigue disponible 🚗\n68.000 km · automático · único dueño'],
    ['in', 'Lo pensás pagar de contado o con financiación?'],
    ['out', 'Financiado, y entrego un Gol 2015'],
    ['in', 'Perfecto, tomamos usados en parte de pago. El tasador lo revisa cuando vengas'],
    ['in', 'Querés venir a verlo y probarlo? Mañana tengo lugar a las *10:30* o a las *17:00*'],
    ['out', 'Mañana a las 17'],
    ['in', 'Listo, quedás agendado para mañana a las *17:00* ✅\nTe recibe Martín, el vendedor. Ya le pasé tus datos y lo del Gol'],
  ],
  clinica: [
    ['out', 'Hola, cuánto cuesta el tratamiento con ácido hialurónico?'],
    ['in', 'Hola! El precio depende de la zona y de la cantidad que se necesite. Por eso empezamos siempre con una *valoración gratuita* con la doctora'],
    ['in', 'Te gustaría reservarla? Esta semana tengo jueves a las *11:00* o viernes a las *18:30*'],
    ['out', 'El viernes me viene bien'],
    ['in', 'Perfecto. A nombre de quién la reservo?'],
    ['out', 'Laura Gómez'],
    ['in', 'Listo, Laura. Tu valoración queda el *viernes a las 18:30* ✅'],
    ['in', 'El día anterior te mando un recordatorio por aquí. Si necesitas cambiarla, solo escríbeme'],
  ],
};

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
const now = () => new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// *negrita* y saltos de línea, como en WhatsApp
function format(text) {
  return escapeHtml(text).replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
}

function scrollDown(log) { log.scrollTop = log.scrollHeight; }

function addDay(log) {
  const d = document.createElement('div');
  d.className = 'day';
  d.textContent = 'Hoy';
  log.append(d);
}

function addMsg(log, who, text, html) {
  const m = document.createElement('div');
  m.className = 'msg ' + who;
  m.innerHTML = (html || format(text)) +
    `<span class="meta">${now()}${who === 'out' ? ' <span class="tk">✓✓</span>' : ''}</span>`;
  log.append(m);
  scrollDown(log);
  return m;
}

function addTyping(log) {
  const t = document.createElement('div');
  t.className = 'msg in typing';
  t.setAttribute('aria-label', 'Escribiendo');
  t.innerHTML = '<i></i><i></i><i></i>';
  log.append(t);
  scrollDown(log);
  return t;
}

/* ---------- Conversaciones de ejemplo ---------- */
async function playScript(phone) {
  const log = phone.querySelector('.ph-log');
  const replay = phone.querySelector('.replay');
  const status = phone.querySelector('.ph-st');
  replay.classList.remove('show');
  log.innerHTML = '';
  addDay(log);
  for (const [who, text] of SCRIPTS[phone.dataset.chat]) {
    if (who === 'in') {
      status.textContent = 'escribiendo...';
      const t = addTyping(log);
      await wait(900 + Math.min(text.length * 12, 900));
      t.remove();
      status.textContent = 'en línea';
    } else {
      await wait(1100);
    }
    addMsg(log, who, text);
    await wait(350);
  }
  replay.classList.add('show');
}

function setupScripted(phone) {
  phone.querySelector('.replay').addEventListener('click', () => playScript(phone));
  if (reduced || !('IntersectionObserver' in window)) { playScript(phone); return; }
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); playScript(phone); }
  }, { threshold: 0.45 });
  io.observe(phone);
}

/* ---------- Demo en vivo (n8n) ---------- */
function getSessionId() {
  const key = 'rehobot-demo-session';
  let id = null;
  try { id = sessionStorage.getItem(key); } catch (e) {}
  if (!id) {
    id = 'web-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2));
    try { sessionStorage.setItem(key, id); } catch (e) {}
  }
  return id;
}

function setupLive(phone) {
  const log = phone.querySelector('.ph-log');
  const form = phone.querySelector('form');
  const input = form.querySelector('input');
  const send = form.querySelector('button');
  const chips = phone.querySelector('.chips');
  const status = phone.querySelector('.ph-st');
  const url = new URLSearchParams(location.search).get('chat') || LIVE_CHAT_URL;
  const sessionId = getSessionId();
  let busy = false;

  addDay(log);
  addMsg(log, 'in', GREETING);

  const fallback = (msg) => addMsg(log, 'in', null,
    `${escapeHtml(msg)}<br><a href="${WHATSAPP}" target="_blank" rel="noopener">Escríbeme por WhatsApp →</a>`);

  async function ask(text) {
    text = text.trim();
    if (!text || busy) return;
    busy = true;
    send.disabled = true;
    chips.hidden = true;
    input.value = '';
    addMsg(log, 'out', text);

    if (!url) {
      await wait(600);
      fallback('La demo en vivo se está configurando. Mientras tanto, te respondo yo directamente.');
      busy = false; send.disabled = false;
      return;
    }

    status.textContent = 'escribiendo...';
    let typing = addTyping(log);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sendMessage', sessionId, chatInput: text }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      let data = await res.json();
      if (Array.isArray(data)) data = data[0] || {};
      let parts = [data.part_1, data.part_2, data.part_3].filter((p) => p && String(p).trim());
      if (!parts.length) parts = [data.output || data.text || 'Perdón, no entendí. Me lo repites?'];
      for (let i = 0; i < parts.length; i++) {
        if (i > 0) { typing = addTyping(log); await wait(700 + Math.min(parts[i].length * 8, 900)); }
        typing.remove();
        addMsg(log, 'in', String(parts[i]));
      }
    } catch (err) {
      typing.remove();
      fallback('Ahora mismo no puedo responder.');
      console.error('Demo en vivo:', err);
    } finally {
      status.textContent = 'en línea';
      busy = false;
      send.disabled = false;
      input.focus({ preventScroll: true });
    }
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
  chips.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => ask(b.textContent)));
}

document.querySelectorAll('.phone[data-chat]').forEach((phone) => {
  if (phone.dataset.chat === 'live') setupLive(phone);
  else setupScripted(phone);
});
