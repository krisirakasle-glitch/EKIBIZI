// ===== Averías nuevas: cubierta (fichas 08–13) y cuadro general (ficha 02) =====
function seccActs(S, el) {
  const a = [];
  if (S.secc === 'ON') a.push({ l: 'Girar la maneta del seccionador a OFF', run: el(() => { S.secc = 'OFF'; return { see: 'Seccionador en OFF. Ojo: el lado de los módulos sigue con tensión mientras haya luz.', log: 'Abre el seccionador (OFF)' }; }) });
  else a.push({ l: 'Girar la maneta del seccionador a ON', run: el(() => { if (S.lock) return { see: 'No gira: tiene el candado puesto.', log: 'Intenta cerrar con el candado puesto', waste: 1 }; S.secc = 'ON'; return { see: 'Seccionador en ON.', log: 'Cierra el seccionador (ON)' }; }) });
  if (!S.lock && S.secc === 'OFF') a.push({ l: 'Poner candado y tarjeta de «No maniobrar»', run: el(() => { S.lock = true; S.usedLock = true; return { see: 'Candado y tarjeta puestos.', log: 'Bloquea y señaliza el seccionador' }; }) });
  if (S.lock) a.push({ l: 'Quitar candado y tarjeta', run: el(() => { S.lock = false; return { see: 'Candado retirado.', log: 'Quita el candado' }; }) });
  return a;
}
const mkEl = (S, roof, gl, gafas) => fn => () => { const w = epiCheck(S, null, roof, gl); if (gafas && !S.epi.gafas) w.push(['gafas', 'Estás trabajando en un cuadro eléctrico sin gafas de protección: un arco puede dañarte los ojos.']); const r = fn(); r.warn = (r.warn || []).concat(w); return r; };

Object.assign(SCEN, {
  // ------------------------------------------------------------------ ficha 10
  fus: {
    title: 'Fusible fundido · caja de string 2', img: 'img/caja.jpg', limit: 9 * 60,
    intro: 'El SCADA avisa de que un string de la caja 2 no da corriente. Estás en la cubierta, delante de la caja abierta. Tienes multímetro, medidor de aislamiento y una bolsa de fusibles de repuesto.',
    init(r) { return { str: 1 + Math.floor(r() * 3), pol: pick(r, ['+', '−']), secc: 'ON', lock: false, open: {}, out: null, placed: null, measured0: false, riso: false, epi: {}, done: false, roof: true, bag: ['gG 16 A 500 V', 'gPV 15 A 1000 V', 'gPV 25 A 1000 V'].sort(() => r() - 0.5) }; },
    hotspots: [{ id: 'secc', l: 'Seccionador', x: 48, y: 65 }, { id: 'fus', l: 'Portafusibles', x: 38, y: 23 }],
    tray: [{ id: 'epi', l: 'EPI' }, { id: 'mult', l: 'Multímetro' }, { id: 'riso', l: 'Medidor de aislamiento' }, { id: 'rep', l: 'Fusibles de repuesto' }, { id: 'inv', l: 'Pantalla del inversor 2' }],
    actions(S, id) {
      const el = mkEl(S, true, true); const hs = []; for (let s = 1; s <= 3; s++) for (const p of ['+', '−']) hs.push(`S${s}${p}`);
      const bad = `S${S.str}${S.pol}`;
      switch (id) {
        case 'epi': return epiActions(S);
        case 'secc': return seccActs(S, el);
        case 'fus': {
          const a = [{ l: 'Leer las etiquetas de los portafusibles', run: () => ({ see: 'De izquierda a derecha: ' + hs.join(' · ') + ' (string 1 a 3, polo + y −).', log: 'Lee las etiquetas de los portafusibles' }) }];
          for (const h of hs) {
            if (!S.open[h]) a.push({ l: `Abrir el portafusibles ${h}`, run: el(() => { const r = { see: `Portafusibles ${h} abierto. Puedes sacar el fusible.`, log: `Abre el portafusibles ${h}` }; if (S.secc === 'ON') r.danger = ['fusload', 'Has abierto un portafusibles en carga (seccionador cerrado): puede saltar un arco.']; S.open[h] = true; return r; }) });
            else {
              if (S.out !== h && !(S.placed && S.placed.h === h)) a.push({ l: `Comprobar la continuidad del fusible ${h}`, run: el(() => ({ see: h === bad ? `Fusible ${h}: OL (circuito abierto). Está fundido.` : `Fusible ${h}: 0,1 Ω. Está bien.`, log: `Comprueba el fusible ${h}`, waste: h === bad ? 0 : 0 })) });
              if (h === bad && S.out !== h && !S.placed) a.push({ l: `Sacar el fusible ${h}`, run: el(() => { S.out = h; return { see: `Fusible ${h} fuera. Es un gPV 15 A 1000 V, ennegrecido.`, log: `Saca el fusible ${h}` }; }) });
              if (S.out === h && S.hold) a.push({ l: `Colocar el fusible que llevas (${S.hold}) en ${h}`, run: el(() => { S.placed = { h, f: S.hold }; S.out = null; const r = { see: `Fusible ${S.hold} colocado en ${h}.`, log: `Coloca un fusible ${S.hold} en ${h}` }; if (S.hold !== 'gPV 15 A 1000 V') r.mistake = S.hold.startsWith('gG') ? 'Un fusible gG es de alterna: no sirve para la continua de los módulos (no corta bien el arco).' : 'Un fusible de 25 A no protege el string: el calibre tiene que ser 15 A, como el original.'; S.hold = null; return r; }) });
              a.push({ l: `Cerrar el portafusibles ${h}`, run: el(() => { if (S.out === h) return { see: 'No puedes cerrarlo vacío: falta el fusible.', log: 'Intenta cerrar un portafusibles vacío', waste: 1 }; S.open[h] = false; return { see: `Portafusibles ${h} cerrado.`, log: `Cierra el portafusibles ${h}` }; }) });
            }
          }
          return a;
        }
        case 'mult': return [{ l: 'Medir tensión a la salida de la caja (+ y −)', run: el(() => { const v = S.secc === 'ON' ? 708 : 0; if (!v) S.measured0 = true; return { see: `El multímetro marca ${v} V.`, log: 'Mide tensión a la salida de la caja' }; }) }];
        case 'riso': return [{ l: `Medir el aislamiento del string ${S.str}`, run: el(() => { const r = { log: `Mide el aislamiento del string ${S.str}` }; if (S.secc === 'ON' || !(S.open[`S${S.str}+`] && S.open[`S${S.str}−`])) { r.see = 'El medidor da error: «Tensión externa presente». Hay que separar el string (seccionador y sus dos portafusibles abiertos).'; r.waste = 1; return r; } S.riso = true; r.see = `Aislamiento del string ${S.str}: 32 MΩ. Correcto: el fusible se fundió por una sobrecorriente puntual, no hay fuga.`; return r; }) }];
        case 'rep': return S.bag.map(f => ({ l: `Coger un fusible ${f}`, run: () => { S.hold = f; return { see: `Llevas un fusible ${f}.`, log: `Coge un fusible ${f}` }; } }));
        case 'inv': return [{ l: 'Leer la corriente de cada string', run: () => {
          const fixed = S.placed && S.placed.f === 'gPV 15 A 1000 V' && !Object.values(S.open).some(Boolean) && S.secc === 'ON';
          if (fixed) { S.done = true; const r = { see: 'String 1: 9,1 A · string 2: 9,0 A · string 3: 9,2 A. ¡Reparado!', log: 'Lee las corrientes: ¡todos los strings producen!' }; if (!S.riso) r.note = 'Antes de cambiar un fusible conviene medir el aislamiento del string, por si se fundió por una fuga.'; return r; }
          return { see: [1, 2, 3].map(k => `String ${k}: ${S.secc === 'OFF' ? 0 : (k === S.str ? 0 : 9.1)} A`).join(' · '), log: 'Lee las corrientes de los strings' }; } }];
      }
      return [];
    },
    telemetry(S) { return [['Inversor 2', S.done ? '14,1 kW · normal' : '9,4 kW · aviso: string sin corriente', S.done ? 'ok' : 'bad'], [`Corriente string ${S.str} (caja 2)`, S.done ? '9,0 A' : '0 A', S.done ? 'ok' : 'bad'], ['Otros strings de la caja 2', '9,1 A', 'ok']]; },
    ficha: `
<h3>Procedimiento: cambio de un fusible de string (ficha 10)</h3>
<ol>
<li>Caja en la <b>cubierta</b>: casco, arnés y enganchado a la línea de vida. Guantes aislantes.</li>
<li>Seccionador a <b>OFF</b>, candado y tarjeta. Verificar 0 V a la salida.</li>
<li><b>Ojo (ficha 10):</b> abrir el seccionador <b>no quita la tensión del lado de los módulos</b>. Por eso solo se abren los portafusibles con el seccionador abierto, sin carga.</li>
<li>Mira tú en el SCADA <b>qué string no da corriente</b> y díselo a Ibrahim. Las etiquetas son S1+, S1−, S2+…</li>
<li>Abrir los dos portafusibles de ese string y comprobar la continuidad de cada fusible.</li>
<li><b>Antes de cambiarlo</b>, medir el aislamiento del string: un fusible fundido puede ser por una fuga a tierra.</li>
<li>Poner un fusible <b>igual al original</b> (tabla), cerrar los portafusibles, quitar el candado, seccionador a ON y comprobar las corrientes.</li>
</ol>
<h3>Tabla: fusible correcto para estos strings</h3>
<table><tr><th>Tipo</th><th>¿Sirve?</th></tr>
<tr><td>gPV 15 A 1000 V (10×38)</td><td>Sí: es el original</td></tr><tr><td>gPV 25 A 1000 V</td><td>No: calibre demasiado alto, no protege</td></tr><tr><td>gG 16 A 500 V</td><td>No: es de alterna</td></tr></table>
<p class="tip">Pista: el fusible fundido no se ve a simple vista. Ibrahim tiene que medir la continuidad: «OL» significa abierto (fundido).</p>`,
  },
  // ------------------------------------------------------------------ ficha 08
  hot: {
    title: 'Punto caliente en un módulo', img: 'img/modulos.jpg', limit: 10 * 60, roofImg: true,
    intro: 'El SCADA ve que un string produce menos que los demás. Es mediodía y hace sol. Estás en el pasillo de la cubierta, junto a los módulos, con la cámara termográfica.',
    init(r) { return { row: 1 + Math.floor(r() * 4), mod: 3 + Math.floor(r() * 20), cause: pick(r, ['suciedad', 'rotura', 'sombra']), clamp: r() < 0.6 ? 1 + Math.floor(r() * 4) : 0, clampFixed: false, thermo: false, looked: false, fixed: false, strOff: false, recheck: false, epi: {}, done: false, roof: true }; },
    hotspots: [{ id: 'campo', l: 'Módulos', x: 30, y: 62 }, { id: 'grapas', l: 'Raíles y grapas', x: 64, y: 59 }],
    tray: [{ id: 'epi', l: 'EPI' }, { id: 'cam', l: 'Cámara termográfica' }, { id: 'caja', l: 'Caja de string' }, { id: 'limp', l: 'Paño, cepillo y agua' }, { id: 'res', l: 'Módulo de reserva' }],
    actions(S, id) {
      const el = mkEl(S, true, false); const elG = mkEl(S, true, true); const M = `fila ${S.row}, módulo ${S.mod}`;
      switch (id) {
        case 'epi': return epiActions(S);
        case 'cam': return [1, 2, 3, 4].map(f => ({ l: `Hacer termografía de la fila ${f}`, run: el(() => {
          if (f !== S.row) return { see: `Fila ${f}: todos los módulos entre 44 y 47 °C. Sin puntos calientes.`, log: `Hace termografía de la fila ${f}` };
          S.thermo = true; if (S.fixed) { S.recheck = true; return { see: `Fila ${f}: todos entre 44 y 47 °C. El punto caliente ha desaparecido.`, log: `Repite la termografía de la fila ${f}` }; }
          return { see: `Fila ${f}: el módulo ${S.mod} tiene un punto caliente a 82 °C (el resto, 45 °C).`, log: `Hace termografía de la fila ${f}` }; }) }));
        case 'campo': {
          const a = [{ l: 'Caminar por encima de los módulos para llegar antes', run: () => ({ see: 'Das un paso sobre un módulo… y oyes un crujido.', log: 'Pisa los módulos', danger: ['step', '¡Nunca se pisan los módulos! Se rompen las células (microgrietas) y puedes resbalar.'] }) }];
          if (S.thermo) a.push({ l: `Ir por el pasillo y mirar de cerca el módulo (${M})`, run: el(() => { S.looked = true; const t = { suciedad: 'Hay un excremento de pájaro seco tapando dos células.', rotura: 'El vidrio tiene una grieta en estrella y una célula está oscura, quemada.', sombra: 'Una rama de mango nueva hace sombra sobre una esquina del módulo a esta hora.' }[S.cause]; return { see: S.fixed ? 'El módulo está bien.' : t, log: `Mira de cerca el módulo de la ${M}` }; }) });
          if (S.looked && S.cause === 'sombra' && !S.fixed) a.push({ l: 'Cortar la rama que hace sombra (desde el pasillo)', run: el(() => { S.fixed = true; return { see: 'Rama cortada. El módulo ya no tiene sombra.', log: 'Corta la rama que hace sombra' }; }) });
          return a;
        }
        case 'limp': return S.looked ? [
          { l: 'Limpiar la zona con paño húmedo y cepillo suave', run: el(() => { const r = { see: 'Zona limpia.', log: 'Limpia la zona del módulo con paño húmedo' }; if (S.cause === 'suciedad') S.fixed = true; else { r.see = 'Lo limpias, pero el problema sigue ahí.'; r.waste = 1; } return r; }) },
          { l: 'Echar un cubo de agua fría sobre el módulo', run: el(() => ({ see: 'Echas el agua sobre el vidrio caliente.', log: 'Echa un cubo de agua fría sobre el módulo caliente', mistake: 'Agua fría sobre un vidrio a 60–80 °C: choque térmico, puede romperse (ficha 08: limpiar a primera hora).' })) }] : [{ l: 'Limpiar todos los módulos', run: () => ({ see: 'Primero hay que saber qué módulo y qué le pasa.', log: 'Quiere limpiar sin saber qué módulo falla', waste: 1 }) }];
        case 'caja': return [S.strOff ? { l: `Volver a conectar el string de la fila ${S.row} (cerrar portafusibles)`, run: elG(() => { S.strOff = false; return { see: 'String conectado de nuevo.', log: 'Vuelve a conectar el string' }; }) }
          : { l: `Desconectar el string de la fila ${S.row} (seccionador y portafusibles)`, run: elG(() => { S.strOff = true; return { see: `String de la fila ${S.row} desconectado: seccionador abierto y portafusibles abiertos. Comprobado: 0 A.`, log: 'Desconecta el string en la caja' }; }) }];
        case 'res': return S.looked && S.cause === 'rotura' && !S.fixed ? [{ l: `Sustituir el módulo de la ${M} por el de reserva`, run: elG(() => {
          const r = { log: 'Sustituye el módulo dañado por el de reserva' };
          if (!S.strOff) { r.danger = ['mc4live', 'Has desconectado los conectores MC4 de un módulo con el string conectado: arco eléctrico. Primero se desconecta el string en la caja.']; }
          S.fixed = true; r.see = 'Módulo cambiado: mismo modelo y potencia. Conectores MC4 bien cerrados y grapas apretadas.'; return r; }) }]
          : [{ l: 'Coger el módulo de reserva', run: () => ({ see: S.looked ? 'Este módulo no hace falta cambiarlo.' : 'Primero hay que localizar el módulo y ver qué le pasa.', log: 'Mira el módulo de reserva', waste: 1 }) }];
        case 'grapas': return [{ l: 'Revisar raíles y grapas de las 4 filas', run: el(() => ({ see: S.clamp && !S.clampFixed ? `Fila ${S.clamp}: una grapa está floja y el módulo se mueve un poco.` : 'Raíles y grapas bien apretados.', log: 'Revisa raíles y grapas' })) },
          ...(S.clamp && !S.clampFixed ? [{ l: `Apretar la grapa floja de la fila ${S.clamp} con la llave dinamométrica`, run: el(() => { S.clampFixed = true; return { see: 'Grapa apretada al par indicado.', log: 'Aprieta una grapa floja' }; }) }] : [])];
      }
      return [];
    },
    check(S) { if (S.fixed && S.recheck && !S.strOff) { S.done = true; return true; } return false; },
    telemetry(S) { return [['Irradiancia', '840 W/m² (buena para termografía)', 'ok'], [`String de la fila ${S.row}`, S.done ? '9,1 A · normal' : '8,3 A · 9 % menos que los demás', S.done ? 'ok' : 'bad'], ['Temperatura ambiente', '33 °C']]; },
    ficha: `
<h3>Procedimiento: punto caliente en un módulo (ficha 08)</h3>
<ol>
<li>Trabajo en altura: casco, arnés enganchado a la línea de vida. <b>Nunca pisar los módulos</b>: se va siempre por el pasillo.</li>
<li>La termografía se hace con <b>sol fuerte</b> (más de 600 W/m²). Mira la irradiancia en el SCADA.</li>
<li>Pide a Ibrahim que haga termografía <b>fila por fila</b> hasta encontrar el módulo caliente.</li>
<li>Que lo mire de cerca y te diga qué ve. Usa la tabla.</li>
<li>Después de solucionarlo, <b>repetir la termografía</b> de esa fila. El string tiene que quedar conectado.</li>
<li>Aprovecha para revisar raíles y grapas (punto 3 de la ficha).</li>
</ol>
<h3>Tabla: causa del punto caliente</h3>
<table><tr><th>Lo que se ve</th><th>Qué hacer</th></tr>
<tr><td>Suciedad localizada (excrementos, hojas)</td><td>Limpiar solo esa zona con paño húmedo y cepillo suave. Nunca agua fría a pleno sol.</td></tr>
<tr><td>Vidrio roto o célula quemada</td><td>Desconectar el string en la caja (con guantes) y sustituir el módulo por uno de reserva igual.</td></tr>
<tr><td>Sombra nueva (rama, antena…)</td><td>Eliminar la sombra.</td></tr></table>
<p class="tip">Pista: tú ves el SCADA, Ibrahim ve los módulos. Él no sabe qué significa cada cosa.</p>`,
  },
  // ------------------------------------------------------------------ ficha 11
  tierra: {
    title: 'Medida de la tierra del pararrayos', img: 'img/tierra.jpg', limit: 10 * 60,
    intro: 'Toca la medida anual de la toma de tierra del pararrayos del ala A. Estás abajo, junto a la bajante del hastial este, con el telurómetro y sus picas auxiliares.',
    init(r) { return { storm: r() < 0.4, waited: false, bad: r() < 0.6, fixedBond: false, bridge: 'cerrado', p: null, c: null, leads: null, ok: false, measuredOk: false, bajFix: r() < 0.5, epi: {}, done: false, roof: false }; },
    hotspots: [{ id: 'baj', l: 'Bajante', x: 50, y: 40 }, { id: 'arq', l: 'Arqueta', x: 56, y: 66 }, { id: 'tel', l: 'Telurómetro', x: 42, y: 76 }, { id: 'picas', l: 'Picas', x: 29, y: 84 }],
    tray: [{ id: 'epi', l: 'EPI' }, { id: 'cielo', l: 'Mirar el cielo' }, { id: 'fin', l: 'Terminar y anotar' }],
    actions(S, id) {
      const el = mkEl(S, false, true);
      const stormNow = S.storm && !S.waited;
      const sd = r => { if (stormNow) r.danger = ['storm', 'Hay tormenta acercándose: no se trabaja en el pararrayos ni en su tierra con riesgo de rayo (ficha 11).']; return r; };
      switch (id) {
        case 'epi': return epiActions(S);
        case 'cielo': return [{ l: 'Mirar el cielo y escuchar', run: () => ({ see: stormNow ? 'Nubes oscuras al este y se oyen truenos a lo lejos.' : 'Cielo despejado. No se oyen truenos.', log: 'Mira el cielo' }) },
          ...(stormNow ? [{ l: 'Esperar a que pase la tormenta (30 minutos)', run: () => { S.waited = true; return { see: 'Pasa la tormenta. Ya no se oyen truenos desde hace 30 minutos.', log: 'Espera a que pase la tormenta' }; } }] : [])];
        case 'baj': return [{ l: 'Revisar la bajante de arriba abajo', run: () => ({ see: S.bajFix ? 'La bajante es continua, pero una grapa de fijación está suelta a unos 3 m y el cable se separa de la pared.' : 'Bajante continua y bien sujeta a la pared.', log: 'Revisa la bajante' }) },
          ...(S.bajFix ? [{ l: 'Volver a fijar la grapa suelta (con escalera, 3 puntos de apoyo)', run: el(() => sd({ see: 'Grapa fijada.', log: 'Fija la grapa suelta de la bajante', then: () => { S.bajFix = false; S.bajDone = true; } })) }] : [])];
        case 'arq': {
          const a = [{ l: 'Abrir la arqueta y mirar la unión', run: () => ({ see: S.bad && !S.fixedBond ? 'La grapa que une la bajante con la pica está verde de óxido y floja.' : 'Unión limpia y bien apretada.', log: 'Abre la arqueta y mira la unión' }) }];
          a.push(S.bridge === 'cerrado' ? { l: 'Abrir el puente de comprobación (separar la bajante de la pica)', run: el(() => sd({ see: 'Puente abierto: la toma de tierra queda separada para medirla sola.', log: 'Abre el puente de comprobación', then: () => S.bridge = 'abierto' })) }
            : { l: 'Cerrar el puente de comprobación', run: el(() => { S.bridge = 'cerrado'; return { see: 'Puente cerrado: el pararrayos vuelve a estar conectado a tierra.', log: 'Cierra el puente de comprobación' }; }) });
          if (S.bad && !S.fixedBond) a.push({ l: 'Limpiar la unión, poner grapa nueva y apretar', run: el(() => sd({ see: 'Grapa nueva, unión limpia con cepillo de alambre y apretada.', log: 'Cambia la grapa de unión', then: () => { S.fixedBond = true; S.ok = false; } })) });
          return a;
        }
        case 'picas': return [5, 10, 20, 40].flatMap(d => []).concat([
          { l: 'Clavar las picas auxiliares a 5 m y 10 m', run: el(() => sd({ see: 'Picas clavadas a 5 m y 10 m de la toma.', log: 'Clava las picas a 5 y 10 m', then: () => { S.p = 5; S.c = 10; } })) },
          { l: 'Clavar las picas auxiliares a 20 m y 40 m, en línea recta', run: el(() => sd({ see: 'Picas clavadas a 20 m (P) y 40 m (C), alineadas con la toma.', log: 'Clava las picas a 20 y 40 m', then: () => { S.p = 20; S.c = 40; } })) }]);
        case 'tel': return [
          { l: 'Conectar: E a la toma, P a la pica de 20 m, C a la de 40 m', run: el(() => sd({ see: 'Cables conectados: E (verde) a la toma, P (amarillo) a la pica intermedia, C (rojo) a la lejana.', log: 'Conecta el telurómetro E-P-C', then: () => S.leads = 'ok' })) },
          { l: 'Conectar: E a la pica de 40 m, P a la toma, C a la de 20 m', run: el(() => sd({ see: 'Cables conectados.', log: 'Conecta el telurómetro (otro orden)', then: () => S.leads = 'mal' })) },
          { l: 'Medir', run: el(() => {
            if (!S.p) return { see: 'Falta clavar las picas auxiliares.', log: 'Intenta medir sin picas', waste: 1 };
            if (!S.leads) return { see: 'Falta conectar los cables del telurómetro.', log: 'Intenta medir sin conectar', waste: 1 };
            const r = sd({ log: 'Mide la resistencia de tierra' });
            let v;
            if (S.bridge === 'cerrado') { v = '3,1'; r.note = 'Con el puente cerrado se mide en paralelo con otras tierras del edificio: la medida sale más baja de lo real. Hay que abrir el puente.'; }
            else if (S.leads === 'mal') { v = '58,0'; r.mistake = 'Con los cables cambiados la medida no vale: E siempre va a la toma que se mide.'; }
            else if (S.p === 5) { v = '4,2'; r.mistake = 'Con las picas tan cerca la medida no es fiable: separarlas 20 m y 40 m.'; }
            else { v = S.bad && !S.fixedBond ? '23,5' : (S.bad ? '7,4' : '6,8'); if (!(S.bad && !S.fixedBond)) S.ok = true; }
            r.see = `Telurómetro: ${v} Ω.`; return r; }) }];
        case 'fin': return [{ l: 'Recoger, cerrar la arqueta y anotar el resultado', run: () => {
          if (!S.ok) return { see: 'Todavía no tienes una medida válida y correcta.', log: 'Quiere terminar sin una medida correcta', waste: 1 };
          const r = { see: 'Medida anotada en el registro. ¡Revisión terminada!', log: 'Anota la medida y termina' };
          if (S.bridge === 'abierto') r.danger = ['bridge', '¡Has dejado el puente de comprobación abierto! El pararrayos se queda sin tierra: un rayo no tendría por dónde ir.'];
          if (S.bajFix) r.note = 'Había una grapa de la bajante suelta: también había que fijarla.';
          S.done = true; return r; } }];
      }
      return [];
    },
    telemetry(S) { return [['Detector de rayos', S.storm && !S.waited ? 'TORMENTA a 15 km, acercándose' : 'sin actividad', S.storm && !S.waited ? 'bad' : 'ok'], ['Última medida (hace 1 año)', '6,9 Ω'], ['Tormentas fuertes este mes', '3']]; },
    ficha: `
<h3>Procedimiento: medida de la toma de tierra del pararrayos (ficha 11)</h3>
<ol>
<li><b>Mira el detector de rayos.</b> Con tormenta en la zona no se trabaja: hay que esperar.</li>
<li>Guantes. Revisar que la <b>bajante sea continua</b> hasta tierra y esté bien sujeta.</li>
<li>Abrir la arqueta y abrir el <b>puente de comprobación</b> para medir la toma sola.</li>
<li>Clavar las picas auxiliares <b>en línea recta: P a 20 m y C a 40 m</b>.</li>
<li>Conectar el telurómetro: <b>E a la toma</b>, <b>P a la pica de 20 m</b>, <b>C a la de 40 m</b>. Medir.</li>
<li>Si sale más de 10 Ω, revisar la unión de la arqueta, repararla y volver a medir.</li>
<li><b>Cerrar el puente de comprobación</b> antes de irse. Anotar la medida.</li>
</ol>
<h3>Tabla: interpretar la medida</h3>
<table><tr><th>Resistencia</th><th>Resultado</th></tr><tr><td>10 Ω o menos</td><td>Correcta</td></tr><tr><td>Más de 10 Ω</td><td>Incorrecta: revisar uniones y picas</td></tr></table>
<p class="warn">Si el puente de comprobación se queda abierto, el pararrayos no tiene tierra.</p>`,
  },
  // ------------------------------------------------------------------ fichas 09 y 13
  linea: {
    title: 'Revisión de la línea de vida y la escalera', img: 'img/linea.jpg', limit: 9 * 60,
    intro: 'Mañana sube un equipo a limpiar paneles. Antes hay que revisar la escalera de acceso y la línea de vida. Ya has subido por la escalera y estás en la cumbrera, junto al primer poste.',
    init(r) { return { wet: r() < 0.4, dried: false, def: pick(r, ['anclaje', 'cable', 'absorbedor']), stair: r() < 0.5, insp: {}, sealedLine: false, sealedStair: false, epi: {}, done: false, roof: true }; },
    hotspots: [{ id: 'poste', l: 'Poste extremo y tensor', x: 20, y: 22 }, { id: 'anc', l: 'Anclajes intermedios', x: 50, y: 50 }, { id: 'cable', l: 'Cable', x: 66, y: 57 }],
    tray: [{ id: 'epi', l: 'EPI' }, { id: 'chapa', l: 'Chapa' }, { id: 'esc', l: 'Escalera de acceso' }, { id: 'reg', l: 'Registro' }],
    actions(S, id) {
      const el = mkEl(S, true, false);
      const wetNow = S.wet && !S.dried;
      const wd = r => { if (wetNow) r.danger = ['wet', 'Estás andando por la chapa mojada: resbala muchísimo. Ficha 09: no subir con la chapa mojada.']; return r; };
      const insp = (k, okT, badT) => () => { const r = el(() => wd({ see: S.def === k ? badT : okT, log: `Revisa: ${k}` }))(); S.insp[k] = true; return r; };
      switch (id) {
        case 'epi': return epiActions(S);
        case 'chapa': return [{ l: 'Tocar la chapa', run: () => ({ see: wetNow ? 'La chapa está mojada por el rocío y resbala.' : 'La chapa está seca.', log: 'Comprueba si la chapa está mojada' }) },
          ...(wetNow ? [{ l: 'Bajar y esperar a que se seque (1 hora)', run: () => { S.dried = true; return { see: 'A media mañana la chapa ya está seca.', log: 'Espera a que se seque la chapa' }; } }] : [])];
        case 'poste': return [{ l: 'Revisar el poste extremo, el tensor y el absorbedor', run: insp('absorbedor', 'Poste firme, tensor bien y absorbedor cerrado, con su precinto.', 'El absorbedor de energía está desplegado (la funda roja asoma): ha retenido una caída.') }];
        case 'anc': return [{ l: 'Revisar los 10 anclajes intermedios', run: insp('anclaje', 'Los 10 anclajes están firmes y sin óxido.', 'El anclaje nº 3 tiene óxido en la base y un tornillo se mueve.') }];
        case 'cable': return [{ l: 'Revisar el cable con el guante, de punta a punta', run: insp('cable', 'Cable tenso, sin hilos rotos ni aplastamientos.', 'Cerca del poste extremo hay varios hilos rotos que pinchan el guante.') }];
        case 'esc': return [
          { l: 'Revisar peldaños, anclajes y zona inferior de la escalera', run: () => { S.insp.escalera = true; return { see: S.stair ? 'El peldaño 6 está suelto. La zona de abajo está despejada y la puerta tiene candado.' : 'Peldaños firmes y sin óxido. Zona inferior despejada y acceso cerrado.', log: 'Revisa la escalera de acceso' }; } },
          { l: 'Subir con la caja de herramientas en la mano', run: () => ({ see: 'Subes con una mano ocupada…', log: 'Sube con la caja de herramientas en la mano', danger: ['3pt', 'En la escalera, tres puntos de apoyo y sin herramientas en las manos (ficha 13). Las herramientas, en bolsa o con cuerda.'] }) },
          ...(S.stair && !S.sealedStair ? [{ l: 'Poner cartel de «Escalera fuera de servicio» y cerrar el acceso', run: () => { S.sealedStair = true; return { see: 'Escalera señalizada y cerrada hasta reparar el peldaño.', log: 'Señaliza la escalera fuera de servicio' }; } },
            { l: 'Apretar el peldaño tú mismo con una llave', run: () => ({ see: 'Lo aprietas… pero el anclaje del peldaño está roto por dentro.', log: 'Intenta reparar el peldaño él mismo', mistake: 'Una escalera fija dañada no se apaña: se señaliza fuera de servicio hasta que la repare un profesional.' }) }] : [])];
        case 'reg': {
          const a = [];
          if (S.insp[S.def] && !S.sealedLine) {
            a.push({ l: 'Precintar la línea de vida: «No usar»', run: () => { S.sealedLine = true; return { see: 'Línea precintada: nadie puede usarla hasta que la revise una persona competente.', log: 'Precinta la línea de vida' }; } });
            a.push({ l: 'Arreglarlo tú y dejar la línea en uso', run: () => ({ see: 'Lo intentas arreglar con lo que tienes…', log: 'Intenta arreglar la línea él mismo', mistake: 'Un elemento de la línea de vida dañado (o que ha retenido una caída) no se repara en el sitio: se precinta y lo revisa una persona competente (ficha 09).' }) });
          }
          a.push({ l: 'Terminar la revisión y rellenar el registro', run: () => {
            const all = ['anclaje', 'cable', 'absorbedor', 'escalera'].every(k => S.insp[k]);
            if (!all) return { see: 'Te faltan elementos por revisar.', log: 'Quiere terminar sin revisarlo todo', waste: 1 };
            if (!S.sealedLine) return { see: 'Has encontrado un defecto en la línea y sigue en uso.', log: 'Quiere terminar con la línea dañada en uso', danger: ['inuse', 'Mañana subirá gente enganchada a una línea de vida dañada. Hay que precintarla.'] };
            const r = { see: 'Revisión anotada. La línea queda precintada hasta su reparación: mañana no se sube. ¡Bien hecho!', log: 'Rellena el registro y termina' };
            if (S.stair && !S.sealedStair) r.note = 'El peldaño suelto: la escalera también tenía que quedar señalizada fuera de servicio.';
            S.done = true; return r; } });
          return a;
        }
      }
      return [];
    },
    telemetry(S) { return [['Humedad relativa', S.wet && !S.dried ? '96 % · rocío' : '58 %', S.wet && !S.dried ? 'bad' : 'ok'], ['Última revisión de la línea', 'hace 11 meses'], ['Equipo de limpieza', 'mañana, 07:00']]; },
    ficha: `
<h3>Procedimiento: revisión de la línea de vida (ficha 09) y la escalera (ficha 13)</h3>
<ol>
<li><b>Escalera:</b> peldaños firmes y sin óxido, zona inferior despejada, acceso cerrado. Se sube con <b>tres puntos de apoyo</b> y sin herramientas en las manos.</li>
<li><b>No subir con la chapa mojada</b>: mira la humedad en el SCADA y pregunta a Ibrahim.</li>
<li>Casco y arnés, siempre enganchado.</li>
<li>Revisar: <b>poste extremo, tensor y absorbedor</b>, los <b>anclajes intermedios</b> y el <b>cable</b> de punta a punta.</li>
<li>Rellenar el registro.</li>
</ol>
<h3>Tabla: qué hacer si hay un defecto</h3>
<table><tr><th>Defecto</th><th>Qué hacer</th></tr>
<tr><td>Anclaje con óxido o flojo</td><td rowspan="3"><b>Precintar la línea («No usar»)</b> y avisar. La revisa una persona competente. No se arregla en el sitio.</td></tr>
<tr><td>Cable con hilos rotos</td></tr><tr><td>Absorbedor desplegado (ha retenido una caída)</td></tr>
<tr><td>Escalera con peldaño suelto</td><td>Señalizar fuera de servicio y cerrar el acceso.</td></tr></table>`,
  },
  // ------------------------------------------------------------------ ficha 12
  bandeja: {
    title: 'Bandeja de cables dañada por el viento', img: 'img/bandeja.jpg', limit: 10 * 60,
    intro: 'Tras un vendaval, un tramo de la bandeja que baja de las cajas de string se ha quedado sin tapa. La tapa está en el suelo. Estás delante, en la escalera de mano.',
    init(r) { return { copper: r() < 0.5, seal: r() < 0.6, secc: 'ON', lock: false, measured0: false, repaired: false, riso: false, lid: false, sealed: false, epi: {}, done: false, roof: false }; },
    hotspots: [{ id: 'tramo', l: 'Tramo sin tapa', x: 50, y: 52 }, { id: 'secc', l: 'Caja de string', x: 52, y: 9 }],
    tray: [{ id: 'epi', l: 'EPI' }, { id: 'mult', l: 'Multímetro y medidor' }, { id: 'mat', l: 'Materiales' }, { id: 'pas', l: 'Pasamuros de la sala' }, { id: 'fin', l: 'Terminar' }],
    actions(S, id) {
      const el = mkEl(S, false, true); const off = S.secc === 'OFF';
      if (!S.epi.casco && id !== 'epi') { /* casco para trabajar en escalera */ }
      switch (id) {
        case 'epi': return epiActions(S);
        case 'secc': return [...seccActs(S, el), { l: 'Abrir los portafusibles del string afectado', run: el(() => { const r = { see: 'Portafusibles abiertos: el tramo de cable queda separado.', log: 'Abre los portafusibles del string' }; if (!off) r.danger = ['fusload', 'Has abierto portafusibles en carga (seccionador cerrado).']; S.fusOpen = true; return r; }) }];
        case 'tramo': {
          const a = [{ l: 'Mirar el cable de cerca, sin tocarlo', run: () => ({ see: S.repaired ? 'El tramo está reparado.' : S.copper ? 'La cubierta del cable está agrietada por el sol y en una grieta se ve el cobre brillar.' : 'La cubierta exterior negra tiene grietas finas por el sol, pero no se ve el cobre ni la capa interior.', log: 'Mira el cable de cerca' }) },
            { l: 'Apartar el cable con la mano para ver detrás', run: () => { const r = { see: 'Detrás está bien.', log: 'Toca el cable dañado con la mano' }; if (S.copper && !(off && S.fusOpen)) r.danger = ['touch', 'Has tocado un cable con el cobre a la vista y en tensión.']; if (!S.epi.guantes) r.warn = [['gloves', 'Estás tocando cables sin guantes aislantes.']]; return r; } }];
          return a;
        }
        case 'mult': return [{ l: 'Verificar ausencia de tensión en el tramo', run: el(() => { const v = off && S.fusOpen ? 0 : 702; if (!v) S.measured0 = true; return { see: `El multímetro marca ${v} V.`, log: 'Verifica tensión en el tramo' }; }) },
          { l: 'Medir el aislamiento del cable', run: el(() => { if (!(off && S.fusOpen)) return { see: 'El medidor da error: «Tensión externa presente».', log: 'Intenta medir aislamiento con tensión', waste: 1 }; if (S.repaired) S.riso = true; return { see: S.copper && !S.repaired ? 'Aislamiento: 0,8 MΩ. Mal.' : 'Aislamiento: 34 MΩ. Correcto.', log: 'Mide el aislamiento del cable' }; }) }];
        case 'mat': {
          const a = [];
          if (!S.repaired) {
            a.push({ l: 'Encintar las grietas con cinta autovulcanizante y cinta UV', run: el(() => { const r = { log: 'Encinta las grietas del cable' }; if (S.copper) { r.see = 'Encintado… pero bajo la cinta sigue el cobre dañado.'; r.mistake = 'Si se ve el cobre, la cinta no vale: hay que sustituir el tramo de cable.'; return r; } if (!(off && S.fusOpen)) r.note = 'Para encintar, mejor con el string desconectado.'; S.repaired = true; r.see = 'Grietas encintadas: autovulcanizante y encima cinta resistente al sol.'; return r; }) });
            a.push({ l: 'Sustituir el tramo de cable (conectores MC4 nuevos)', run: el(() => { const r = { log: 'Sustituye el tramo de cable' }; if (!(off && S.fusOpen)) { r.danger = ['live', 'Has cortado y conectado cable solar con el string en tensión.']; } else if (!S.measured0) r.danger = ['verify', 'No has verificado la ausencia de tensión antes de trabajar.']; S.repaired = true; r.see = 'Tramo nuevo de cable solar H1Z2Z2-K con conectores MC4 bien crimpados.'; if (!S.copper) { r.waste = 1; r.note = 'Con grietas solo superficiales bastaba con encintar.'; } return r; }) });
          }
          if (!S.lid) a.push({ l: 'Colocar una tapa nueva y atornillarla', run: () => { S.lid = true; return { see: 'Tapa nueva puesta y atornillada: el cable vuelve a estar protegido del sol.', log: 'Pone una tapa nueva a la bandeja' }; } });
          return a;
        }
        case 'pas': return [{ l: 'Revisar el pasamuros por donde entra a la sala', run: () => ({ see: S.seal && !S.sealed ? 'El sellado del pasamuros está agrietado: entra polvo y agua a la sala técnica.' : 'Pasamuros bien sellado.', log: 'Revisa el pasamuros' }) },
          ...(S.seal && !S.sealed ? [{ l: 'Resellar con masilla ignífuga', run: () => { S.sealed = true; return { see: 'Pasamuros resellado.', log: 'Resella el pasamuros' }; } }] : [])];
        case 'fin': return [{ l: 'Reconectar y terminar', run: el(() => {
          if (!S.repaired || !S.lid) return { see: 'Todavía falta reparar el cable o poner la tapa.', log: 'Quiere terminar sin acabar', waste: 1 };
          S.secc = 'ON'; S.lock = false; S.fusOpen = false; S.done = true;
          const r = { see: 'Portafusibles cerrados, candado quitado y seccionador en ON. ¡Bandeja reparada!', log: 'Reconecta y termina' };
          const n = []; if (S.copper && !S.riso) n.push('Después de cambiar el tramo hay que medir el aislamiento antes de reconectar.'); if (S.seal && !S.sealed) n.push('El pasamuros estaba agrietado (punto 3 de la ficha 12) y no se ha resellado.');
          if (n.length) r.note = n.join(' '); return r; }) }];
      }
      return [];
    },
    telemetry(S) { return [['Aislamiento (Riso) inversor 1', S.copper && !S.repaired ? '2,1 MΩ · bajando' : '35 MΩ', S.copper && !S.repaired ? 'bad' : 'ok'], ['Viento', 'calmado'], ['Inversor 1', S.secc === 'OFF' ? '0 kW · sin tensión CC' : '13,8 kW']]; },
    ficha: `
<h3>Procedimiento: bandeja de cables (ficha 12)</h3>
<ol>
<li>Casco y guantes. Escalera de mano con tres puntos de apoyo.</li>
<li>Pide a Ibrahim que <b>mire el cable sin tocarlo</b> y te diga exactamente qué ve. Usa la tabla.</li>
<li>Para trabajar en el cable: seccionador a OFF, candado, <b>portafusibles del string abiertos</b> y verificar 0 V.</li>
<li>Reparar según la tabla. Si se cambia el tramo, <b>medir el aislamiento</b> antes de reconectar.</li>
<li>Poner la tapa (punto 1 de la ficha), revisar el <b>pasamuros</b> (punto 3) y reconectar.</li>
</ol>
<h3>Tabla: daño en el cable</h3>
<table><tr><th>Lo que se ve</th><th>Qué hacer</th></tr>
<tr><td>Grietas finas en la cubierta exterior, sin ver el cobre</td><td>Encintar: autovulcanizante + cinta resistente al sol</td></tr>
<tr><td>Se ve el cobre o la capa interior</td><td><b>Sustituir el tramo</b> con el string desconectado y medir aislamiento</td></tr></table>
<p class="tip">Pista: el SCADA te da una pista sobre lo grave que es el daño. Compáralo con lo que dice Ibrahim.</p>`,
  },
  // ------------------------------------------------------------------ ficha 02
  cgbt: {
    title: 'Salta un diferencial del cuadro general', img: 'img/cgbt.jpg', limit: 8 * 60,
    intro: 'Se ha quedado sin luz un circuito del hospital. Estás en la sala técnica, delante del cuadro general de baja tensión, con la puerta cerrada.',
    init(r) { const c = pick(r, [['Lavandería', ['lavadora 1', 'lavadora 2', 'secadora']], ['Laboratorio', ['centrífuga', 'nevera de reactivos', 'autoclave']], ['Bombeo de agua', ['bomba 1', 'bomba 2', 'clorador']]]); return { circ: c[0], eq: c[1], bad: Math.floor(r() * 3), door: false, rcd: 'abajo', conn: [true, true, true], trips: 0, tagged: false, epi: {}, done: false, roof: false, gafas: true, tested: false }; },
    hotspots: [{ id: 'cuadro', l: 'Cuadro general', x: 50, y: 50 }, { id: 'ctl', l: 'Controlador', x: 70, y: 33 }],
    tray: [{ id: 'epi', l: 'EPI' }, { id: 'eq', l: 'Equipos del circuito' }, { id: 'fin', l: 'Terminar' }],
    actions(S, id) {
      const el = mkEl(S, false, true, true);
      const anyBadOn = S.conn[S.bad];
      switch (id) {
        case 'epi': return epiActions(S);
        case 'ctl': return [{ l: 'Leer las alarmas del controlador', run: () => ({ see: `Alarma: «Circuito ${S.circ.toUpperCase()} sin tensión · 10:42».`, log: 'Lee el controlador' }) }];
        case 'cuadro': {
          const a = [];
          if (!S.door) a.push({ l: 'Abrir la puerta del cuadro', run: () => { S.door = true; return { see: 'Puerta abierta. Se ven los interruptores: todos arriba menos el diferencial 4, que está abajo.', log: 'Abre la puerta del cuadro' }; } });
          else {
            a.push({ l: 'Leer las etiquetas de los diferenciales', run: () => ({ see: `D1 Quirófanos · D2 UCI y urgencias · D3 Hospitalización · D4 ${S.circ} · D5 Alumbrado.`, log: 'Lee las etiquetas' }) });
            a.push({ l: 'Subir el diferencial 4', run: el(() => {
              const r = { log: 'Rearma el diferencial 4' }; S.trips++;
              if (anyBadOn) { S.rcd = 'abajo'; r.see = '¡Clac! Vuelve a saltar enseguida.'; if (S.trips >= 3) r.mistake = 'Rearmar una y otra vez sin buscar la causa puede dañar la instalación y es peligroso.'; return r; }
              S.rcd = 'arriba'; r.see = 'El diferencial 4 aguanta arriba.'; if (S.conn.every((c, i) => c || i === S.bad)) { S.found = true; r.see += ` Funciona todo menos el equipo que está desenchufado (${S.eq[S.bad]}).`; } return r; }) });
            a.push({ l: 'Sujetar la palanca del diferencial arriba con una brida', run: () => ({ see: 'No lo haces.', log: 'Intenta anular el diferencial', danger: ['bypass', '¡Nunca se anula un diferencial! Protege a las personas de electrocutarse.'] }) });
            a.push({ l: 'Pulsar el botón de test de los demás diferenciales', run: el(() => { S.tested = true; return { see: 'D1, D2, D3 y D5 saltan al pulsar test y se rearman bien.', log: 'Prueba los otros diferenciales con el botón de test' }; }) });
            a.push({ l: 'Quitar la tapa interior del cuadro para ver los cables', run: () => ({ see: 'Detrás de la tapa hay pletinas con 400 V.', log: 'Quita la tapa interior con tensión', danger: ['cover', 'Quitar la tapa interior deja partes en tensión al aire: solo con las cinco reglas de oro.'] }) });
          }
          return a;
        }
        case 'eq': {
          const a = S.eq.map((n, i) => S.conn[i]
            ? { l: `Desenchufar ${n}`, run: () => { S.conn[i] = false; return { see: `Has desenchufado: ${n}.`, log: `Desenchufa ${n}` }; } }
            : { l: `Volver a enchufar ${n}`, run: () => { S.conn[i] = true; const r = { see: `Has vuelto a enchufar: ${n}.`, log: `Vuelve a enchufar ${n}` }; if (S.rcd === 'arriba' && i === S.bad) { S.rcd = 'abajo'; S.found = true; r.see += ' ¡Clac! Salta el diferencial 4: este equipo tiene una fuga.'; } return r; } });
          if (S.found && !S.tagged) a.push({ l: `Dejar desenchufado el equipo (${S.eq[S.bad]}) con la etiqueta «Avería · No usar»`, run: () => { if (S.conn[S.bad]) return { see: 'Primero hay que desenchufarla.', log: 'Quiere etiquetar un equipo enchufado', waste: 1 }; S.tagged = true; return { see: 'Equipo etiquetado y apartado para que lo repare el servicio técnico.', log: `Etiqueta ${S.eq[S.bad]} como averiada` }; } });
          return a;
        }
        case 'fin': return [{ l: 'Comprobar que el circuito tiene tensión y cerrar el cuadro', run: () => {
          const others = S.conn.every((c, i) => c || i === S.bad);
          if (S.rcd !== 'arriba' || S.conn[S.bad] || !S.tagged || !others) return { see: 'Todavía no está resuelto: el circuito tiene que quedar con tensión, el equipo averiado etiquetado y los demás funcionando.', log: 'Quiere terminar sin resolver', waste: 1 };
          S.done = true; const r = { see: `Circuito ${S.circ} con tensión. Cuadro cerrado. ¡Resuelto!`, log: 'Comprueba el circuito y cierra el cuadro' };
          if (!S.tested) r.note = 'Ficha 02: aprovechar para probar los diferenciales con el botón de test (mensual).'; return r; } }];
      }
      return [];
    },
    telemetry(S) { return [[`Circuito ${S.circ}`, S.done ? 'con tensión' : (S.rcd === 'arriba' ? 'con tensión' : 'SIN TENSIÓN'), S.done || S.rcd === 'arriba' ? 'ok' : 'bad'], ['Circuitos críticos (quirófanos, UCI, urgencias)', 'con tensión', 'ok'], ['Fuga a tierra detectada', S.found ? 'sí, al conectar un equipo' : '—']]; },
    ficha: `
<h3>Procedimiento: ha saltado un diferencial (ficha 02)</h3>
<ol>
<li>Guantes aislantes y <b>gafas de protección</b> antes de tocar el cuadro.</li>
<li>Que Ibrahim te diga <b>qué diferencial está abajo</b> y a qué circuito pertenece.</li>
<li>Un diferencial salta por una <b>fuga a tierra</b>. Antes de rearmarlo, <b>desenchufar todos los equipos</b> de ese circuito.</li>
<li>Rearmar. Si aguanta, volver a enchufar los equipos <b>de uno en uno</b>: el que lo haga saltar es el averiado.</li>
<li>Dejar el equipo averiado desenchufado y <b>etiquetado</b>. Enchufar el resto.</li>
<li>Aprovechar para probar los demás diferenciales con el <b>botón de test</b> (mensual).</li>
</ol>
<p class="warn">Nunca: anular un diferencial, rearmarlo una y otra vez sin buscar la causa, ni quitar la tapa interior con tensión.</p>
<p class="tip">Pista: en el SCADA ves que los circuitos críticos siguen con tensión. ¡Menos mal! Pero hay que resolverlo.</p>`,
  },
});
