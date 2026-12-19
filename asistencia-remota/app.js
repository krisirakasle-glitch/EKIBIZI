// ===== Asistencia remota: conexión, voz y juego =====
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOCAL = new URLSearchParams(location.search).has('local');
const PREFIX = 'ekibizi-coop-v1-';
let role = null, code = null, scId = 'spd3', SC = null, ST = null;
let net = { send() { }, connected: false }, peer = null, conn = null, bc = null;
let localStream = null, actx = null, t0 = null, tick = null, ended = false;
const G = { errors: 0, mistakes: 0, waste: 0, seen: {}, notes: [], dangers: [], hist: [] };

/* ---------------- voz ---------------- */
async function getMic() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { }
  if (localStream) return localStream;
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    meter(localStream, '#mMe');
  } catch (e) {
    // sin micrófono: flujo silencioso para poder recibir la voz del compañero
    if (actx) localStream = actx.createMediaStreamDestination().stream;
    flash('No hay acceso al micrófono: podrás oír a tu compañero, pero él no te oirá. Revisa el permiso del micrófono en Chrome.', 'note');
  }
  return localStream;
}
function meter(stream, sel) {
  if (!actx) return;
  try {
    const src = actx.createMediaStreamSource(stream), an = actx.createAnalyser(); an.fftSize = 512; src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    const loop = () => { an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) { const x = (v - 128) / 128; s += x * x; } const rms = Math.sqrt(s / buf.length); $(sel).style.width = Math.min(100, rms * 400) + '%'; requestAnimationFrame(loop); };
    loop();
  } catch (e) { }
}
function playRemote(stream) {
  const a = $('#remoteAudio'); a.srcObject = stream;
  a.play().catch(() => { $('#sound').hidden = false; });
  meter(stream, '#mPeer'); setNet(true, 'conectados · voz activa');
}
$('#sound').onclick = () => { $('#remoteAudio').play().then(() => $('#sound').hidden = true).catch(() => { }); if (actx && actx.state === 'suspended') actx.resume(); };
$('#mic').onclick = () => {
  const m = $('#mic').getAttribute('aria-pressed') !== 'true'; $('#mic').setAttribute('aria-pressed', String(m));
  $('#mic').setAttribute('aria-label', m ? 'Activar el micrófono' : 'Silenciar el micrófono');
  if (localStream) localStream.getAudioTracks().forEach(t => t.enabled = !m);
};

/* ---------------- red ---------------- */
function setNet(ok, txt) {
  net.connected = ok; $('#netDot').className = 'dot ' + (ok ? 'ok' : 'bad'); $('#netT').textContent = txt;
}
function wire(sendFn) { net.send = o => { try { sendFn(o); } catch (e) { } }; }

function hostRoom() {
  if (LOCAL) {
    bc = new BroadcastChannel(PREFIX + code); wire(o => bc.postMessage(o)); bc.onmessage = e => recv(e.data);
    lStat('wait', 'Sala creada (modo prueba en este ordenador). Esperando a Santurtzi…'); $('#goL').disabled = false; return;
  }
  if (typeof Peer === 'undefined') { lStat('bad', 'No se ha podido cargar el sistema de conexión (¿sin internet?). Podéis jugar sin conexión hablando en persona o por Meet.'); return; }
  peer = new Peer(PREFIX + code.toLowerCase(), { debug: 1 });
  peer.on('open', () => { lStat('wait', 'Sala creada. Esperando a que Santurtzi escriba el código…'); $('#goL').disabled = false; });
  peer.on('connection', c => {
    conn = c; wire(o => conn.open && conn.send(o));
    c.on('open', () => { lStat('ok', '¡Santurtzi se ha conectado!'); setNet(true, 'conectados'); });
    c.on('data', recv); c.on('close', () => { setNet(false, 'Santurtzi se ha desconectado'); lStat('bad', 'Santurtzi se ha desconectado.'); });
  });
  peer.on('call', async call => { call.answer(await getMic()); call.on('stream', playRemote); });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
  peer.on('error', e => {
    if (e.type === 'unavailable-id') { code = makeCode(scId); $('#codeOut').textContent = code; peer.destroy(); hostRoom(); return; }
    lStat('bad', 'Problema de conexión (' + e.type + '). Podéis jugar sin conexión hablando en persona o por Meet.');
  });
}
function joinRoom() {
  sStat('wait', 'Conectando con Lunsar…'); let done = false;
  const fail = (t) => { if (done) return; sStat('bad', t); $('#soloS').hidden = false; };
  setTimeout(() => { if (!net.connected && !done) fail('No se ha podido conectar todavía. Comprobad el código o seguid sin conexión.'); }, 15000);
  if (LOCAL) {
    bc = new BroadcastChannel(PREFIX + code); wire(o => bc.postMessage(o)); bc.onmessage = e => recv(e.data);
    net.send({ t: 'hello' }); return;
  }
  if (typeof Peer === 'undefined') return fail('No se ha podido cargar el sistema de conexión (¿sin internet?).');
  peer = new Peer({ debug: 1 });
  peer.on('open', () => {
    conn = peer.connect(PREFIX + code.toLowerCase(), { reliable: true }); wire(o => conn.open && conn.send(o));
    conn.on('open', async () => { done = true; net.send({ t: 'hello' }); const call = peer.call(PREFIX + code.toLowerCase(), await getMic()); call.on('stream', playRemote); });
    conn.on('data', recv);
    conn.on('close', () => { setNet(false, 'Lunsar se ha desconectado'); });
  });
  peer.on('error', e => { if (e.type === 'peer-unavailable') fail(`No existe la sala ${code}. ¿Lunsar la ha creado? Revisad el código.`); else fail('Problema de conexión (' + e.type + ').'); });
}
function recv(m) {
  if (!m || typeof m !== 'object') return;
  if (role === 'lunsar') {
    if (m.t === 'hello') {
      setNet(true, LOCAL ? 'conectados (modo prueba)' : 'conectados'); lStat('ok', '¡Santurtzi se ha conectado!');
      net.send({ t: 'scen', code });
      if (t0) { net.send({ t: 'start', el: Date.now() - t0 }); net.send({ t: 'tel', rows: SC.telemetry(ST) }); G.hist.forEach(h => net.send(h)); }
    }
  } else if (role === 'santurtzi') {
    if (m.t === 'scen' && typeof m.code === 'string' && /^[A-Z]{4}$/.test(m.code)) { setNet(true, LOCAL ? 'conectados (modo prueba)' : 'conectados'); if (!SC) { code = m.code; startSanturtzi(true); } }
    if (m.t === 'start' && typeof m.el === 'number') { t0 = Date.now() - m.el; runTimer(); waitMsg(false); }
    if (m.t === 'tel' && Array.isArray(m.rows)) renderTel(m.rows);
    if (m.t === 'act') addLog(m);
    if (m.t === 'end') showEnd(m.res);
  }
}

/* ---------------- sala de espera ---------------- */
function lStat(k, t) { $('#lDot').className = 'dot ' + k; $('#lStat').textContent = t; }
function sStat(k, t) { $('#sDot').className = 'dot ' + k; $('#sStat').textContent = t; }
document.querySelectorAll('.role').forEach(b => b.onclick = () => {
  role = b.dataset.role; document.querySelectorAll('.role').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  $('#stepL').hidden = role !== 'lunsar'; $('#stepS').hidden = role !== 'santurtzi';
  if (role === 'santurtzi') setTimeout(() => $('#codeIn').focus(), 50);
});
document.querySelectorAll('button.sc').forEach(b => b.onclick = () => {
  if (code) return; scId = b.dataset.sc; document.querySelectorAll('button.sc').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
});
$('#mkRoom').onclick = async () => {
  $('#mkRoom').disabled = true; document.querySelectorAll('.sc,.role').forEach(x => x.disabled = true);
  code = makeCode(scId === 'azar' ? IDS[Math.floor(Math.random() * IDS.length)] : scId); $('#codeOut').textContent = code; $('#roomBox').hidden = false; $('#mkRoom').hidden = true;
  await getMic(); hostRoom();
};
$('#goL').onclick = () => startLunsar();
$('#soloL').onclick = () => { if (!code) code = makeCode(scId === 'azar' ? IDS[Math.floor(Math.random() * IDS.length)] : scId); startLunsar(); };
$('#codeIn').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); };
$('#codeIn').onkeydown = e => { if (e.key === 'Enter') $('#join').click(); };
$('#join').onclick = async () => {
  const c = $('#codeIn').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(c) || LETTERS.indexOf(c[0]) < 0) { sStat('bad', 'El código tiene 4 letras. Revísalo.'); return; }
  code = c; $('#join').disabled = true; await getMic(); joinRoom();
};
$('#soloS').onclick = () => { startSanturtzi(false); };

/* ---------------- comunes de juego ---------------- */
function enterGame(who) {
  $('#lobby').hidden = true; $('#game').hidden = false; $('#whoT').textContent = who; $('#codeP').textContent = 'Sala ' + code;
  if (!net.connected) setNet(false, LOCAL ? 'esperando (modo prueba)' : 'sin conexión');
  else setNet(true, $('#netT').textContent);
  scrollTo(0, 0);
}
function runTimer() {
  clearInterval(tick);
  const f = () => { const s = Math.floor((Date.now() - t0) / 1000); $('#timer').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  f(); tick = setInterval(f, 500);
}
let flashT = null;
function flash(html, kind = '') {
  const a = $('#alert'); a.className = 'alert ' + kind; a.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="flex-shrink:0"><path d="M12 3L2 20h20z"/><path d="M12 10v4M12 17v.5"/></svg><div>${html}</div>`;
  a.hidden = false; clearTimeout(flashT); flashT = setTimeout(() => a.hidden = true, 7000);
}

/* ---------------- LUNSAR ---------------- */
let target = null;
function startLunsar() {
  SC = SCEN[scenOfCode(code)]; ST = SC.init(rngFrom(code));
  enterGame('Lunsar · técnico');
  $('#main').innerHTML = `
  <div id="lunL">
    <div class="view" id="view"><img src="${SC.img}" alt="Lo que ves delante de ti"><div id="hsBox"></div><div id="see" aria-live="polite">${esc(SC.intro)}</div></div>
    <div><div class="lbl" style="margin-bottom:6px">Herramientas y equipos</div><div class="tray" id="tray"></div></div>
  </div>
  <div id="lunR">
    <div class="card"><div id="see2" aria-live="polite"></div><div class="lbl" style="margin-bottom:6px" id="actT">Toca un elemento de la imagen o una herramienta</div><div id="acts"></div></div>
    <div class="card"><div class="lbl" style="margin-bottom:8px">Tu EPI</div><div class="epi" id="epi"></div></div>
    <div class="card"><div class="lbl" style="margin-bottom:8px">Lo que has hecho y visto</div><div class="hist" id="hist"></div></div>
  </div>`;
  $('#hsBox').innerHTML = SC.hotspots.map(h => `<button class="hs" data-id="${h.id}" style="left:${h.x}%;top:${h.y}%" aria-pressed="false"><span class="r"></span><span class="t">${esc(h.l)}</span></button>`).join('');
  $('#tray').innerHTML = SC.tray.map(t => `<button data-id="${t.id}" aria-pressed="false">${esc(t.l)}</button>`).join('');
  document.querySelectorAll('.hs,#tray button').forEach(b => b.onclick = () => selectTarget(b.dataset.id));
  t0 = Date.now(); runTimer(); renderEpi();
  net.send({ t: 'start', el: 0 }); net.send({ t: 'tel', rows: SC.telemetry(ST) });
}
function nameOf(id) { const h = SC.hotspots.find(x => x.id === id) || SC.tray.find(x => x.id === id); return h ? h.l : id; }
function selectTarget(id) {
  target = id; document.querySelectorAll('.hs,#tray button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  renderActs();
}
function renderActs() {
  if (!target) return; const list = SC.actions(ST, target);
  $('#actT').textContent = nameOf(target);
  $('#acts').innerHTML = list.map((a, i) => `<button data-i="${i}">${esc(a.l)}</button>`).join('');
  $('#acts').querySelectorAll('button').forEach(b => b.onclick = () => doAction(list[+b.dataset.i]));
  if (innerWidth < 900) $('#lunR').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function doAction(a) {
  if (ended) return;
  const r = a.run() || {}; if (r.then) r.then();
  const dangers = [];
  (r.warn || []).forEach(([k, t]) => { if (!G.seen[k]) { G.seen[k] = 1; dangers.push(t); } });
  if (r.danger && !G.seen[r.danger[0]]) { G.seen[r.danger[0]] = 1; dangers.push(r.danger[1]); }
  G.errors += dangers.length; G.dangers.push(...dangers);
  if (r.waste) G.waste++;
  if (r.mistake) { G.mistakes++; G.notes.push(r.mistake); }
  if (r.note && !G.notes.includes(r.note)) G.notes.push(r.note);
  $('#see').textContent = r.see || ''; $('#see2').textContent = r.see || '';
  const h = document.createElement('div'); h.innerHTML = `<b>${esc(a.l)}</b><br>${esc(r.see || '')}`; if (dangers.length) h.className = 'd';
  $('#hist').prepend(h);
  if (dangers.length) flash('<b>¡Peligro!</b> ' + dangers.map(esc).join('<br>'));
  else if (r.mistake) flash(esc(r.mistake), 'note');
  const msg = { t: 'act', log: r.log || a.l, danger: dangers.length ? dangers.join(' ') : '', mistake: r.mistake || '' };
  G.hist.push(msg); net.send(msg); net.send({ t: 'tel', rows: SC.telemetry(ST) });
  if (SC.check) SC.check(ST);
  renderEpi(); renderActs();
  if (ST.done) setTimeout(finishLunsar, 900);
}
function renderEpi() { $('#epi').innerHTML = epiStatus(ST).map(e => `<span class="${e.on ? 'on' : ''}">${e.on ? '✓' : '✗'} ${esc(e.n)}</span>`).join(''); }
function finishLunsar() {
  if (ended) return; ended = true; clearInterval(tick);
  const secs = Math.round((Date.now() - t0) / 1000);
  let stars = 3; if (G.errors) stars--; if (secs > SC.limit) stars--; if (G.mistakes) stars--; stars = Math.max(1, stars);
  const res = { title: SC.title, secs, limit: SC.limit, errors: G.errors, mistakes: G.mistakes, waste: G.waste, stars, dangers: G.dangers, notes: G.notes, lock: !!ST.usedLock };
  net.send({ t: 'end', res }); showEnd(res);
}

/* ---------------- SANTURTZI ---------------- */
function startSanturtzi(online) {
  SC = SCEN[scenOfCode(code)]; ST = SC.init(rngFrom(code));
  enterGame('Santurtzi · asistencia');
  $('#main').innerHTML = `
  <div id="sanL"><div class="lbl" style="color:var(--tq)">Ficha técnica · solo la ves tú</div><h2>${esc(SC.title)}</h2>${SC.ficha}</div>
  <div id="sanR">
    <div class="card" id="waitBox"><div class="status"><span class="dot wait"></span><span>${online ? 'Esperando a que Lunsar empiece la reparación…' : 'Sin conexión: Lunsar te contará lo que ve y lo que hace. Pon el cronómetro en marcha cuando empecéis.'}</span></div>${online ? '' : '<button class="btn" id="startS" style="margin-top:10px">Empezar cronómetro</button>'}</div>
    <div class="card"><div class="lbl" style="margin-bottom:8px">Datos del sistema (SCADA)</div><div class="tel" id="tel"></div></div>
    <div class="card"><div class="lbl" style="margin-bottom:4px">Lo que hace Ibrahim</div><div style="font-size:12px;color:#9FB3BA;margin-bottom:8px">Ves sus acciones, pero no los resultados: pregúntale qué ve.</div><div class="hist" id="log"><div>Todavía nada.</div></div></div>
  </div>`;
  renderTel(SC.telemetry(ST));
  if (!online) { $('#startS').onclick = () => { t0 = Date.now(); runTimer(); waitMsg(false); }; setNet(false, 'sin conexión · habláis por otro medio'); }
}
function waitMsg(show) { const w = $('#waitBox'); if (w) w.hidden = !show; }
function renderTel(rows) {
  const el = $('#tel'); if (!el) return;
  el.innerHTML = rows.slice(0, 8).map(r => `<div><span>${esc(r[0])}</span><b class="${r[2] === 'bad' ? 'bad' : r[2] === 'ok' ? 'ok' : ''}">${esc(r[1])}</b></div>`).join('');
}
let logN = 0;
function addLog(m) {
  const el = $('#log'); if (!el) return; if (!logN) el.innerHTML = ''; logN++;
  const d = document.createElement('div'); d.textContent = `${logN}. ${String(m.log || '').slice(0, 200)}`;
  if (m.danger) { d.className = 'd'; d.textContent += ' — ⚠ ' + String(m.danger).slice(0, 300); }
  else if (m.mistake) { d.textContent += ' — ' + String(m.mistake).slice(0, 200); }
  el.prepend(d);
  if (m.danger) flash('<b>Ibrahim ha hecho algo peligroso.</b> ' + esc(String(m.danger).slice(0, 300)));
}

/* ---------------- final (los dos) ---------------- */
function showEnd(res) {
  if (!res || typeof res !== 'object') return; ended = true; clearInterval(tick);
  const n = x => Number.isFinite(+x) ? +x : 0, secs = n(res.secs), mm = String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0');
  const stars = Math.max(0, Math.min(3, n(res.stars)));
  const star = on => `<svg width="44" height="44" viewBox="0 0 24 24" fill="${on ? '#E5A11C' : 'none'}" stroke="#E5A11C" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/></svg>`;
  const list = (a, col) => (Array.isArray(a) ? a : []).slice(0, 10).map(t => `<div style="color:${col}">${esc(t)}</div>`).join('');
  $('#endCard').innerHTML = `<div style="display:flex;justify-content:center;gap:6px">${[0, 1, 2].map(i => star(i < stars)).join('')}</div>
   <h2>${stars === 3 ? '¡Reparación perfecta!' : stars === 2 ? '¡Avería reparada!' : 'Avería reparada, pero…'}</h2>
   <p style="margin:0;color:#3A4A4F">${esc(res.title || '')}</p>
   <div class="stats"><div><small>Tiempo (objetivo ${Math.round(n(res.limit) / 60)} min)</small><b style="color:${secs > n(res.limit) ? '#C0392B' : '#2E9E5B'}">${mm}</b></div><div><small>Errores de seguridad</small><b style="color:${n(res.errors) ? '#C0392B' : '#2E9E5B'}">${n(res.errors)}</b></div><div><small>Acciones innecesarias</small><b>${n(res.waste)}</b></div></div>
   <div style="text-align:left;font-size:14px;line-height:1.5;display:flex;flex-direction:column;gap:6px">${list(res.dangers, '#B03A2E')}${list(res.notes, '#9C6B2A')}${res.lock ? '<div style="color:#2E9E5B">Bien: habéis usado candado y tarjeta para bloquear el seccionador.</div>' : ''}${!n(res.errors) && !(res.notes || []).length ? '<div style="color:#2E9E5B">Sin errores: así se trabaja en una instalación real.</div>' : ''}</div>
   <p style="margin:0;font-size:14px;color:#5C6B70">Para la siguiente, cambiad los papeles: quien estaba en Lunsar pasa a Santurtzi.</p>
   <div><button class="btn" id="again">Otra avería</button></div>`;
  $('#endOv').hidden = false; $('#again').onclick = () => location.reload();
}
window.__coop = { get ST() { return ST; }, get G() { return G; }, doActionByLabel: (id, lab) => { selectTarget(id); const a = SC.actions(ST, id).find(x => x.l.startsWith(lab)); if (a) doAction(a); return !!a; } };
