// ===== Averías del modo cooperativo «Asistencia remota» =====
// Cada avería: estado inicial aleatorio (según el código de sala), acciones de Lunsar,
// telemetría para Santurtzi y la ficha que solo ve Santurtzi.

function rngFrom(code) {
  let h = 2166136261; for (const c of code) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return function () { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const IDS = ['spd3', 'iso5', 'aire', 'fus', 'hot', 'tierra', 'linea', 'bandeja', 'cgbt'];
function scenOfCode(code) { return IDS[LETTERS.indexOf(code[0]) % IDS.length]; }
function makeCode(sc) {
  const want = IDS.indexOf(sc); let first;
  do { first = LETTERS[Math.floor(Math.random() * LETTERS.length)]; } while (LETTERS.indexOf(first) % IDS.length !== want);
  let c = first; for (let i = 0; i < 3; i++) c += LETTERS[Math.floor(Math.random() * LETTERS.length)]; return c;
}

// --- utilidades comunes de seguridad ---
function epiCheck(S, ctx, needRoof, needGloves) {
  const out = [];
  if (needRoof && !(S.epi.casco && S.epi.arnes && S.epi.linea)) out.push(['roof', 'Estás trabajando en la cubierta sin casco, arnés o sin estar enganchado a la línea de vida.']);
  if (needGloves && !S.epi.guantes) out.push(['gloves', 'Estás tocando equipos eléctricos sin guantes aislantes.']);
  return out;
}
function epiActions(S) {
  const a = [];
  if (!S.epi.casco) a.push({ l: 'Ponerse el casco', run: () => { S.epi.casco = true; return { see: 'Casco puesto.', log: 'Se pone el casco' }; } });
  if (S.gafas && !S.epi.gafas) a.push({ l: 'Ponerse las gafas de protección', run: () => { S.epi.gafas = true; return { see: 'Gafas de protección puestas.', log: 'Se pone las gafas' }; } });
  if (!S.epi.guantes) a.push({ l: 'Ponerse los guantes aislantes', run: () => { S.epi.guantes = true; return { see: 'Guantes aislantes puestos (clase 0, 1000 V).', log: 'Se pone los guantes' }; } });
  if (S.roof !== false) {
    if (!S.epi.arnes) a.push({ l: 'Ponerse el arnés', run: () => { S.epi.arnes = true; return { see: 'Arnés puesto y ajustado.', log: 'Se pone el arnés' }; } });
    if (!S.epi.linea) a.push({ l: 'Engancharse a la línea de vida', run: () => S.epi.arnes ? (S.epi.linea = true, { see: 'Mosquetón enganchado a la línea de vida.', log: 'Se engancha a la línea de vida' }) : { see: 'No puedes engancharte: primero tienes que ponerte el arnés.', log: 'Intenta engancharse sin arnés', waste: 1 } });
  }
  if (!a.length) a.push({ l: 'Revisar el EPI', run: () => ({ see: 'Llevas todo el EPI puesto.', log: 'Revisa su EPI' }) });
  return a;
}
function epiStatus(S) {
  const it = [['casco', 'Casco'], ['guantes', 'Guantes']]; if (S.gafas) it.push(['gafas', 'Gafas']); if (S.roof !== false) it.push(['arnes', 'Arnés'], ['linea', 'Línea de vida']);
  return it.map(([k, n]) => ({ n, on: !!S.epi[k] }));
}

const SCEN = {
  // ------------------------------------------------------------------
  spd3: {
    title: 'Protector de sobretensiones · caja de string 3', img: 'img/caja.jpg', limit: 8 * 60,
    intro: 'Tras una tormenta, el inversor 3 no produce. Estás en la cubierta, delante de la caja de string 3, con la tapa abierta.',
    init(r) {
      const v = pick(r, [600, 1000]);
      const refs = ['VAL-MS 600DC', 'VAL-MS 1000DC', 'VAL-MS 230AC'].sort(() => r() - 0.5);
      return { v, voc: Math.round(v * (0.72 + r() * 0.08)), bad: pick(r, ['+', '−', '⏚']), refs, slots: { '+': 'ok', '−': 'ok', '⏚': 'ok' }, hold: null,
        secc: 'ON', lock: false, measured0: false, epi: {}, done: false, roof: true };
    },
    hotspots: [{ id: 'secc', l: 'Seccionador', x: 48, y: 65 }, { id: 'spd', l: 'Protector de sobretensiones', x: 64, y: 21 }, { id: 'fus', l: 'Portafusibles', x: 38, y: 23 }],
    tray: [{ id: 'epi', l: 'EPI' }, { id: 'mult', l: 'Multímetro' }, { id: 'rep', l: 'Repuestos' }, { id: 'inv', l: 'Inversor 3' }],
    actions(S, id) {
      const el = (fn) => () => { const w = epiCheck(S, id, true, true); const r = fn(); r.warn = (r.warn || []).concat(w); return r; };
      const name = { '+': 'positivo (+)', '−': 'negativo (−)', '⏚': 'tierra (⏚)' };
      switch (id) {
        case 'epi': return epiActions(S);
        case 'secc': {
          const a = [];
          if (S.secc === 'ON') a.push({ l: 'Girar la maneta a OFF', run: el(() => { S.secc = 'OFF'; return { see: 'Seccionador en OFF. La caja queda separada del inversor 3.', log: 'Abre el seccionador (OFF)' }; }) });
          else a.push({ l: 'Girar la maneta a ON', run: el(() => {
            if (S.lock) return { see: 'No gira: tiene puesto el candado.', log: 'Intenta cerrar el seccionador con el candado puesto', waste: 1 };
            if (Object.values(S.slots).includes('empty')) return { see: 'Seccionador en ON… pero falta un cartucho en el protector: la instalación queda sin protección.', log: 'Cierra el seccionador con un hueco vacío en el protector', danger: ['nospd', 'Has dado tensión con el protector incompleto: la caja queda sin protección contra rayos.'], then: () => { S.secc = 'ON'; } };
            S.secc = 'ON'; return { see: 'Seccionador en ON.', log: 'Cierra el seccionador (ON)' }; }) });
          if (!S.lock && S.secc === 'OFF') a.push({ l: 'Poner candado y tarjeta de «No maniobrar»', run: el(() => { S.lock = true; S.usedLock = true; return { see: 'Candado y tarjeta puestos: nadie puede volver a conectarlo.', log: 'Bloquea y señaliza el seccionador' }; }) });
          if (S.lock) a.push({ l: 'Quitar candado y tarjeta', run: el(() => { S.lock = false; return { see: 'Candado retirado.', log: 'Quita el candado' }; }) });
          return a;
        }
        case 'mult': return [
          { l: 'Medir tensión entre + y −', run: el(() => { const v = S.secc === 'ON' ? S.voc : 0; if (v === 0) S.measured0 = true; return { see: `El multímetro marca ${v} V entre + y −.`, log: 'Mide tensión entre + y −' }; }) },
          { l: 'Medir tensión entre + y tierra', run: el(() => ({ see: `El multímetro marca ${S.secc === 'ON' ? Math.round(S.voc / 2) : 0} V entre + y tierra.`, log: 'Mide tensión entre + y tierra' })) },
          { l: 'Medir tensión entre − y tierra', run: el(() => ({ see: `El multímetro marca ${S.secc === 'ON' ? Math.round(S.voc / 2) : 0} V entre − y tierra.`, log: 'Mide tensión entre − y tierra' })) }];
        case 'spd': {
          const win = k => S.slots[k] === 'empty' ? 'hueco vacío' : S.slots[k] === 'ok' ? (k === S.bad ? 'ROJA' : 'verde') : 'verde (nuevo)';
          const a = [{ l: 'Mirar las ventanitas de los cartuchos', run: () => ({ see: 'Ventanitas · ' + Object.keys(S.slots).map(k => `${name[k]}: ${win(k)}`).join(' · '), log: 'Mira las ventanitas del protector' }) },];
          for (const k of Object.keys(S.slots)) {
            if (S.slots[k] !== 'empty') a.push({ l: `Sacar el cartucho ${name[k]}`, run: el(() => {
              const res = { see: '', log: `Saca el cartucho ${name[k]}` };
              if (S.secc === 'ON') res.danger = ['arc', 'Has sacado un cartucho con el seccionador cerrado: puede saltar un arco eléctrico. Primero se corta la tensión.'];
              else if (!S.measured0) res.danger = ['verify', 'No has comprobado la ausencia de tensión con el multímetro antes de tocar (tercera regla de oro).'];
              if (k !== S.bad && S.slots[k] === 'ok') { res.see = `Cartucho ${name[k]} fuera. Su ventanita estaba en verde: estaba bien.`; res.waste = 1; }
              else res.see = `Cartucho ${name[k]} fuera.`;
              S.slots[k] = 'empty'; return res; }) });
            else if (S.hold) a.push({ l: `Colocar el cartucho que llevas (${S.hold}) en el hueco ${name[k]}`, run: el(() => {
              const ok = S.hold === (S.v === 600 ? 'VAL-MS 600DC' : 'VAL-MS 1000DC'), over = S.v === 600 && S.hold === 'VAL-MS 1000DC';
              S.slots[k] = ok ? 'new' : over ? 'new' : 'wrong'; const res = { see: `Cartucho ${S.hold} colocado en el hueco ${name[k]}. Ventanita en verde.`, log: `Coloca un cartucho ${S.hold} en el hueco ${name[k]}` };
              if (S.secc === 'ON') res.danger = ['arc2', 'Has colocado un cartucho con el seccionador cerrado: hay tensión. Primero se corta.'];
              if (!ok && !over) { res.mistake = `Has puesto un cartucho ${S.hold}, que no sirve para esta instalación de ${S.v} V.`; }
              if (over) res.note = 'El cartucho de 1000 V funciona, pero en una instalación de 600 V lo correcto es el de 600 V.';
              S.hold = null; return res; }) });
          }
          return a;
        }
        case 'fus': return [{ l: 'Mirar los fusibles', run: () => ({ see: 'Los 6 fusibles están bien: ninguno fundido.', log: 'Revisa los fusibles' }) }];
        case 'rep': return S.refs.map((ref, i) => ({ l: `Coger el cartucho ${'ABC'[i]}: ${ref}`, run: () => { S.hold = ref; return { see: `Llevas en la mano el cartucho ${ref}.`, log: `Coge un cartucho de repuesto (${ref})` }; } }));
        case 'inv': return [
          { l: 'Leer la placa de características', run: () => ({ see: `Placa del inversor: tensión máxima de entrada CC: ${S.v} V. Potencia: 20 kW.`, log: 'Lee la placa del inversor' }) },
          { l: 'Comprobar si produce', run: () => {
            const fixed = S.slots[S.bad] !== 'ok' && !Object.values(S.slots).includes('empty');
            if (S.secc === 'ON' && fixed) {
              const wrong = Object.values(S.slots).includes('wrong');
              if (wrong) return { see: 'El inversor marca 0 kW y alarma «SPD»: el cartucho puesto no es el adecuado.', log: 'Comprueba el inversor: sigue en alarma' };
              S.done = true; return { see: 'El inversor 3 produce 14,2 kW. ¡Reparado!', log: 'Comprueba el inversor: ¡produce!' };
            }
            return { see: `El inversor 3 marca 0 kW. Pantalla: ${S.secc === 'OFF' ? '«Sin tensión CC»' : '«Alarma SPD»'}.`, log: 'Comprueba el inversor: 0 kW' }; } }];
      }
      return [];
    },
    telemetry(S) {
      const fixed = S.done;
      return [['Inversor 1, 2, 4–7', '14 kW · normal', 'ok'], ['Inversor 3', fixed ? '14,2 kW · normal' : (S.secc === 'OFF' ? '0 kW · sin tensión CC' : '0 kW · ALARMA SPD'), fixed ? 'ok' : 'bad'],
        ['Seccionador caja 3', 'sin telemetría', ''], ['Tormenta', 'ya ha pasado', 'ok']];
    },
    ficha: `
<h3>Procedimiento: cambio de cartucho del protector de sobretensiones (fichas 10 y 11)</h3>
<ol>
<li>La caja está en la <b>cubierta</b>: casco, arnés y <b>enganchado a la línea de vida</b> antes de tocar nada. Para tocar equipos eléctricos, <b>guantes aislantes</b>.</li>
<li><b>Cortar:</b> seccionador de la caja a <b>OFF</b>.</li>
<li><b>Bloquear y señalizar:</b> candado y tarjeta en el seccionador.</li>
<li><b>Verificar ausencia de tensión</b> con el multímetro entre + y −. Debe marcar <b>0 V</b>.</li>
<li>Localizar el cartucho dañado: el que tenga la <b>ventanita en rojo</b>. Sacar solo ese.</li>
<li>Elegir el cartucho de repuesto según la tabla y colocarlo en el mismo hueco.</li>
<li>Quitar el candado, seccionador a <b>ON</b> y comprobar que el inversor produce.</li>
</ol>
<h3>Tabla: qué cartucho poner</h3>
<table><tr><th>Tensión máxima de la instalación<br><small>(placa del inversor)</small></th><th>Cartucho correcto</th></tr>
<tr><td>Hasta 600 V CC</td><td>VAL-MS 600DC</td></tr><tr><td>Hasta 1000 V CC</td><td>VAL-MS 1000DC</td></tr></table>
<p class="warn">Un cartucho de <b>alterna (AC)</b> nunca sirve en el lado de continua. Si el cartucho es de menos tensión que la instalación, no protege.</p>
<p class="tip">Pista: Ibrahim no tiene esta ficha. Pregúntale lo que ve: colores, referencias, lo que marca el multímetro, la placa del inversor…</p>`,
  },
  // ------------------------------------------------------------------
  iso5: {
    title: 'Fallo de aislamiento · inversor 5', img: 'img/caja.jpg', limit: 12 * 60,
    intro: 'El inversor 5 no arranca y marca «Riso bajo». Estás delante de su caja de string, en la cubierta. Tienes multímetro, medidor de aislamiento, crimpadora y conectores MC4 nuevos.',
    init(r) { return { bad: 1 + Math.floor(r() * 4), conn: pick(r, ['C1', 'C2', 'C3', 'C4']), vals: [1, 2, 3, 4].map(() => 30 + Math.round(r() * 15)), secc: 'ON', lock: false, fus: 'cerrados', measured0: false, fixed: false, remeasured: false, foundString: false, epi: {}, done: false, roof: true }; },
    hotspots: [{ id: 'secc', l: 'Seccionador', x: 48, y: 65 }, { id: 'fus', l: 'Portafusibles de los strings', x: 38, y: 23 }],
    tray: [{ id: 'epi', l: 'EPI' }, { id: 'mult', l: 'Multímetro' }, { id: 'riso', l: 'Medidor de aislamiento' }, { id: 'roof', l: 'Ir a los paneles' }, { id: 'inv', l: 'Inversor 5' }],
    actions(S, id) {
      const el = (fn, roof = true, gl = true) => () => { const w = epiCheck(S, id, roof, gl); const r = fn(); r.warn = (r.warn || []).concat(w); return r; };
      switch (id) {
        case 'epi': return epiActions(S);
        case 'secc': {
          const a = [];
          if (S.secc === 'ON') a.push({ l: 'Girar la maneta a OFF', run: el(() => { S.secc = 'OFF'; return { see: 'Seccionador en OFF.', log: 'Abre el seccionador (OFF)' }; }) });
          else a.push({ l: 'Girar la maneta a ON', run: el(() => { if (S.lock) return { see: 'No gira: tiene el candado puesto.', log: 'Intenta cerrar con el candado puesto', waste: 1 }; S.secc = 'ON'; return { see: 'Seccionador en ON.', log: 'Cierra el seccionador (ON)' }; }) });
          if (!S.lock && S.secc === 'OFF') a.push({ l: 'Poner candado y tarjeta de «No maniobrar»', run: el(() => { S.lock = true; S.usedLock = true; return { see: 'Candado y tarjeta puestos.', log: 'Bloquea y señaliza el seccionador' }; }) });
          if (S.lock) a.push({ l: 'Quitar candado y tarjeta', run: el(() => { S.lock = false; return { see: 'Candado retirado.', log: 'Quita el candado' }; }) });
          return a;
        }
        case 'fus': return [S.fus === 'cerrados'
          ? { l: 'Abrir los 4 portafusibles', run: el(() => { const r = { see: 'Portafusibles abiertos: cada string queda separado.', log: 'Abre los portafusibles' }; if (S.secc === 'ON') r.danger = ['loadfus', 'Has abierto los portafusibles con el seccionador cerrado, en carga: puede saltar un arco. Primero se abre el seccionador.']; S.fus = 'abiertos'; return r; }) }
          : { l: 'Cerrar los 4 portafusibles', run: el(() => { S.fus = 'cerrados'; return { see: 'Portafusibles cerrados.', log: 'Cierra los portafusibles' }; }) }];
        case 'mult': return [{ l: 'Medir tensión entre + y − a la salida', run: el(() => { const v = S.secc === 'ON' ? 712 : 0; if (!v) S.measured0 = true; return { see: `El multímetro marca ${v} V.`, log: 'Mide tensión a la salida de la caja' }; }) }];
        case 'riso': return [1, 2, 3, 4].map(k => ({ l: `Medir aislamiento del string ${k}`, run: el(() => {
          const r = { log: `Mide el aislamiento del string ${k}` };
          if (S.secc === 'ON' || S.fus === 'cerrados') { r.danger = ['risoV', 'Has medido aislamiento con el circuito conectado: hay que abrir seccionador y portafusibles antes. Puedes dañar el medidor y los equipos.']; r.see = 'El medidor da error: «Tensión externa presente».'; return r; }
          if (!S.measured0) r.danger = ['verify2', 'No has verificado la ausencia de tensión con el multímetro antes de trabajar (tercera regla de oro).'];
          const v = k === S.bad ? (S.fixed ? 36 : 0.4) : S.vals[k - 1];
          if (k === S.bad && S.fixed) S.remeasured = true;
          r.see = `Aislamiento del string ${k}: ${String(v).replace('.', ',')} MΩ.`; return r; }) }));
        case 'roof': return [1, 2, 3, 4].map(k => ({ l: `Revisar los conectores MC4 del string ${k}`, run: el(() => {
          const r = { log: `Revisa los conectores del string ${k}` };
          if (S.fus === 'cerrados') r.danger = ['mc4load', 'Has manipulado conectores MC4 con el string conectado: nunca se desconectan en carga. Abre antes los portafusibles.'];
          if (k === S.bad) { S.foundString = true; r.see = `String ${k}: ` + ['C1', 'C2', 'C3', 'C4'].map(c => c === S.conn ? (S.fixed ? `${c} nuevo` : `${c} MAL CERRADO, con agua dentro`) : `${c} bien`).join(' · '); }
          else { r.see = `String ${k}: los 4 conectores (C1–C4) están bien cerrados y secos.`; r.waste = 1; }
          return r; }, true, true) })).concat(S.foundString && !S.fixed ? ['C1', 'C2', 'C3', 'C4'].map(c => ({ l: `Sustituir el conector ${c} del string ${S.bad} (crimpadora)`, run: el(() => {
            const r = { log: `Sustituye el conector ${c} del string ${S.bad}` };
            if (S.fus === 'cerrados') r.danger = ['mc4load', 'Has manipulado conectores MC4 con el string conectado: nunca se desconectan en carga.'];
            if (c === S.conn) { S.fixed = true; r.see = `Conector ${c} sustituido por uno nuevo, bien crimpado y cerrado.`; } else { r.see = `Has cambiado el conector ${c}, pero ese estaba bien.`; r.waste = 1; }
            return r; }) })) : []);
        case 'inv': return [
          { l: 'Leer la pantalla', run: () => ({ see: S.done ? 'Inversor 5: en marcha, 13,6 kW.' : `Inversor 5: ${S.secc === 'OFF' ? '«Sin tensión CC»' : 'ALARMA «Riso bajo»: 0,4 MΩ. Mínimo 1 MΩ'}.`, log: 'Lee la pantalla del inversor' }) },
          { l: 'Rearrancar el inversor', run: () => {
            if (S.secc === 'OFF' || S.fus === 'abiertos') return { see: 'No arranca: no le llega tensión de los paneles.', log: 'Intenta rearrancar sin tensión CC', waste: 1 };
            if (!S.fixed) { return { see: 'Arranca… y a los 10 segundos se para: «Riso bajo».', log: 'Rearranca el inversor con el fallo sin reparar', danger: ['restart', 'Has forzado el arranque con una fuga a tierra: puede haber tensión en partes metálicas.'] }; }
            S.done = true; const r = { see: 'Inversor 5 en marcha: 13,6 kW. ¡Reparado!', log: 'Rearranca el inversor: ¡produce!' };
            if (!S.remeasured) r.note = 'Lo correcto era volver a medir el aislamiento del string reparado antes de conectar.';
            return r; } }];
      }
      return [];
    },
    telemetry(S) { return [['Inversor 5', S.done ? '13,6 kW · normal' : (S.secc === 'OFF' ? '0 kW · sin tensión CC' : '0 kW · ALARMA Riso bajo'), S.done ? 'ok' : 'bad'], ['Riso global medido por el inversor', S.done ? '35 MΩ' : '0,4 MΩ', S.done ? 'ok' : 'bad'], ['Strings conectados al inversor 5', '4']]; },
    ficha: `
<h3>Procedimiento: localizar un fallo de aislamiento</h3>
<ol>
<li>Caja en la <b>cubierta</b>: casco, arnés y línea de vida. Para tocar equipos eléctricos, <b>guantes aislantes</b>.</li>
<li><b>Las 5 reglas de oro:</b> abrir el seccionador (OFF) · candado y tarjeta · verificar 0 V con el multímetro · (puesta a tierra: no aplica aquí) · señalizar.</li>
<li><b>Abrir los portafusibles</b> para separar los strings. <b>Nunca</b> antes de abrir el seccionador: se abrirían en carga.</li>
<li>Medir el aislamiento <b>string por string</b>.</li>
<li>Revisar los conectores MC4 del string con fallo y sustituir el dañado (siempre con el string desconectado).</li>
<li><b>Volver a medir</b> el string reparado.</li>
<li>Cerrar portafusibles, quitar candado, seccionador a ON y rearrancar el inversor.</li>
</ol>
<h3>Tabla: interpretar la medida</h3>
<table><tr><th>Aislamiento medido</th><th>Qué significa</th></tr>
<tr><td>Más de 1 MΩ</td><td>Correcto</td></tr><tr><td>Menos de 1 MΩ</td><td><b>Fallo:</b> fuga a tierra en ese string</td></tr></table>
<p class="warn">Un inversor con «Riso bajo» no se rearranca hasta reparar el fallo.</p>
<p class="tip">Pista: los valores los ve Ibrahim. Pídele que te los lea uno a uno.</p>`,
  },
  // ------------------------------------------------------------------
  aire: {
    title: 'Refrigeración de la sala técnica', img: 'img/sala_bat.jpg', limit: 10 * 60,
    intro: 'El aire acondicionado de la sala de baterías se ha parado y la temperatura sube. Estás dentro de la sala técnica.',
    init(r) { return { code: pick(r, ['A17', 'A12']), set: pick(r, [16, 30]), filt: pick(r, ['muy sucios', 'limpios']), obst: pick(r, ['hojas de mango', 'una bolsa de plástico', 'un nido de pájaros']), door: false, mt: 'ON', split: 'parado', filtClean: false, extClean: false, shed: false, epi: {}, done: false, roof: false, temp: 36 }; },
    hotspots: [{ id: 'split', l: 'Split', x: 8, y: 26 }, { id: 'bms', l: 'Baterías y BMS', x: 52, y: 62 }, { id: 'cuadro', l: 'Cuadro eléctrico', x: 33, y: 50 }],
    tray: [{ id: 'epi', l: 'EPI' }, { id: 'door', l: 'Puerta' }, { id: 'mando', l: 'Mando del split' }, { id: 'ext', l: 'Unidad exterior' }, { id: 'agua', l: 'Cubo de agua' }],
    actions(S, id) {
      const el = (fn) => () => { const w = epiCheck(S, id, false, true); const r = fn(); r.warn = (r.warn || []).concat(w); return r; };
      const sp = () => S.mt === 'ON';
      switch (id) {
        case 'epi': return epiActions(S);
        case 'door': return [S.door ? { l: 'Cerrar la puerta', run: () => { S.door = false; return { see: 'Puerta cerrada.', log: 'Cierra la puerta' }; } } : { l: 'Abrir la puerta para ventilar', run: () => { S.door = true; S.vent = true; return { see: 'Puerta abierta. Entra algo de aire, aunque fuera hace 33 °C.', log: 'Abre la puerta para ventilar' }; } }];
        case 'bms': return [
          { l: 'Leer la pantalla del BMS', run: () => ({ see: S.code === 'A17' ? `BMS: alarma A17 · temperatura ambiente alta · sala a ${S.temp} °C · celdas a 38 °C.` : `BMS: alarma A12 · sobretemperatura de celda · celda más caliente a 46 °C · sala a ${S.temp} °C.`, log: 'Lee el BMS' }) },
          { l: 'Silenciar la alarma sonora', run: () => ({ see: 'Alarma silenciada (sigue activa en pantalla).', log: 'Silencia la alarma sonora' }) },
          { l: 'Desactivar las protecciones del BMS', run: () => ({ see: 'Has desactivado las protecciones.', log: 'Desactiva las protecciones del BMS', danger: ['bmsoff', 'Las protecciones del BMS evitan incendios en las baterías. Nunca se desactivan.'] }) },
          { l: 'Abrir un módulo de batería para mirar', run: () => ({ see: 'No lo abres: tiene un precinto del fabricante.', log: 'Intenta abrir un módulo de batería', danger: ['open', 'Los módulos de litio no se abren: riesgo de cortocircuito e incendio. Solo el fabricante.'] }) }];
        case 'cuadro': return [
          sp() ? { l: 'Bajar el magnetotérmico del split', run: el(() => { S.mt = 'OFF'; return { see: 'Magnetotérmico del split en OFF: sin tensión.', log: 'Corta la alimentación del split' }; }) } : { l: 'Subir el magnetotérmico del split', run: el(() => { S.mt = 'ON'; return { see: 'Magnetotérmico del split en ON.', log: 'Da tensión al split' }; }) },
          { l: 'Desconectar cargas no críticas (deslastre)', run: el(() => { S.shed = true; return { see: 'Cargas no críticas desconectadas: las baterías se descargan más despacio y se calientan menos.', log: 'Desconecta las cargas no críticas', waste: S.code === 'A17' ? 0 : 0 }; }) }];
        case 'split': return [
          { l: 'Abrir la tapa y mirar los filtros', run: () => ({ see: `Los filtros están ${S.filtClean ? 'limpios' : S.filt}.`, log: 'Mira los filtros del split' }) },
          { l: 'Sacar y limpiar los filtros', run: el(() => { const r = { log: 'Limpia los filtros' }; if (sp()) r.danger = ['fan', 'Has metido las manos en el split con tensión: el ventilador puede arrancar. Primero se corta en el cuadro.']; if (S.filt === 'limpios' && !S.filtClean) { r.see = 'Los filtros ya estaban limpios.'; r.waste = 1; } else r.see = 'Filtros limpios y colocados.'; S.filtClean = true; return r; }) }];
        case 'ext': return [
          { l: 'Revisar la unidad exterior', run: () => ({ see: S.extClean ? 'La rejilla está despejada.' : `La rejilla está tapada por ${S.obst}.`, log: 'Revisa la unidad exterior' }) },
          ...(!S.extClean ? [{ l: `Retirar lo que tapa la rejilla`, run: el(() => { const r = { see: 'Rejilla despejada.', log: 'Despeja la rejilla de la unidad exterior' }; if (sp()) r.danger = ['fanext', 'Has metido la mano en la unidad exterior con tensión: el ventilador puede arrancar.']; S.extClean = true; return r; }) }] : [])];
        case 'mando': return [
          { l: 'Mirar el mando', run: () => ({ see: `Mando: split ${S.split}, consigna ${S.set} °C.`, log: 'Mira el mando' }) },
          ...[16, 20, 24, 28].map(t => ({ l: `Poner la consigna a ${t} °C`, run: () => { S.set = t; return { see: `Consigna: ${t} °C.`, log: `Pone la consigna a ${t} °C` }; } })),
          { l: 'Encender el split', run: () => {
            if (!sp()) return { see: 'No enciende: no tiene tensión (magnetotérmico en OFF).', log: 'Intenta encender el split sin tensión', waste: 1 };
            S.split = 'en marcha';
            if (!S.extClean || (S.filt === 'muy sucios' && !S.filtClean)) { S.split = 'parado'; return { see: 'Arranca… y a los 2 minutos se para por sobrepresión: algo impide que disipe el calor.', log: 'Enciende el split: se vuelve a parar' }; }
            if (S.set !== 24) return { see: `El split está en marcha a ${S.set} °C.`, log: `Enciende el split a ${S.set} °C`, note: S.set < 24 ? 'Una consigna tan baja fuerza el compresor y gasta mucha energía.' : 'Con esa consigna la sala no baja de 28 °C: las baterías siguen sufriendo.' };
            return { see: 'El split está en marcha a 24 °C. Sale aire frío.', log: 'Enciende el split a 24 °C' }; } },
          { l: 'Esperar 20 minutos y medir la temperatura', run: () => {
            const ok = S.split === 'en marcha' && S.set === 24 && (S.code === 'A17' || S.shed);
            if (ok) { S.done = true; S.temp = 29; return { see: 'La sala baja a 29 °C y el BMS quita la alarma. ¡Reparado!', log: 'Mide la temperatura: ¡29 °C, alarma resuelta!' }; }
            if (S.split === 'en marcha' && S.set === 24 && S.code === 'A12') { S.temp = 31; return { see: 'La sala baja a 31 °C, pero el BMS sigue en alarma A12: la celda está a 45 °C.', log: 'Mide la temperatura: sigue la alarma A12', waste: 1 }; }
            S.temp = Math.min(40, S.temp + 1); return { see: `La sala está a ${S.temp} °C y sigue subiendo.`, log: 'Mide la temperatura: sigue subiendo', waste: 1 }; } }];
        case 'agua': return [{ l: 'Echar agua sobre las baterías para enfriarlas', run: () => ({ see: 'No lo haces: el compañero de mantenimiento te para a tiempo.', log: 'Intenta echar agua sobre las baterías', danger: ['water', '¡Agua sobre baterías! Cortocircuito, gases e incendio. Nunca.'] }) }];
      }
      return [];
    },
    telemetry(S) { return [['Temperatura de la sala', `${S.temp} °C`, S.temp > 30 ? 'bad' : 'ok'], ['Alarma del BMS', S.done ? 'ninguna' : 'ACTIVA (código en la pantalla del BMS)', S.done ? 'ok' : 'bad'], ['Split', S.split, S.split === 'en marcha' ? 'ok' : 'bad']]; },
    ficha: `
<h3>Procedimiento: recuperar la refrigeración (ficha de baterías LiFePO₄)</h3>
<ol>
<li>Pide a Ibrahim que <b>lea el código de alarma del BMS</b> y mira la tabla.</li>
<li>Ventilar: <b>abrir la puerta</b> de la sala.</li>
<li>Antes de tocar el split por dentro o la unidad exterior: <b>cortar su magnetotérmico</b> en el cuadro (con guantes).</li>
<li>Revisar y limpiar los <b>filtros</b> si están sucios.</li>
<li>Revisar la <b>unidad exterior</b>: la rejilla tiene que estar despejada.</li>
<li>Dar tensión, encender el split con consigna de <b>24 °C</b> y comprobar la temperatura a los 20 minutos.</li>
</ol>
<h3>Tabla: códigos de alarma del BMS</h3>
<table><tr><th>Código</th><th>Significado</th><th>Qué hacer además</th></tr>
<tr><td>A17</td><td>Temperatura ambiente alta</td><td>Recuperar la refrigeración</td></tr>
<tr><td>A12</td><td>Sobretemperatura de celda</td><td>Recuperar la refrigeración <b>y desconectar cargas no críticas</b> (deslastre) para bajar la corriente</td></tr>
<tr><td>A21</td><td>Desequilibrio de celdas</td><td>No tocar: avisar al fabricante</td></tr></table>
<p class="warn">Nunca: agua cerca de las baterías, abrir módulos de batería ni desactivar las protecciones del BMS.</p>
<p class="tip">Pista: Ibrahim ve los filtros, el mando y la unidad exterior. Tú no.</p>`,
  },
};
