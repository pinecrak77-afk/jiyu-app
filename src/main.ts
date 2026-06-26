"use strict";
import '../styles.scss';

/* ============================================================
   TIPOS
   ============================================================ */
interface Config {
  productName: string;
  centralPromise: string;
  couponCode: string;
  whatsappNumber: string;
  validity: string;
  brand: string;
}

interface Profile {
  tag: string;
  para: string;
  freq: string;
  freqShort: string;
  emphasis: string;
  type: string;
}

interface QuizResult {
  answers: Record<string, string>;
  profile: Profile;
}

interface CheckinDay {
  pads?: boolean;
  water?: boolean;
  sleep?: boolean;
}

interface Photos {
  before: string | null;
  after: string | null;
}

interface AppState {
  name: string | null;
  quiz: QuizResult | null;
  checkins: Record<string, CheckinDay>;
  milestones: number[];
  coupon: boolean;
  photos: Photos;
  iosHintDismissed: boolean;
}

interface QuizQuestion {
  id: string;
  q: string;
  opts: [string, string][];
}

/* ============================================================
   CONFIG  —  👉 REEMPLAZA AQUÍ TUS DATOS DE NEGOCIO
   ============================================================ */
const CONFIG: Config = {
  productName:    'Almohadillas tonificantes JIYU',
  centralPromise: 'piel más luminosa y de textura suave en 30 días',
  couponCode:     'NATURAL20',
  whatsappNumber: '573000000000',
  validity:       '30 días',
  brand:          'Natural Life',
};

/* ============================================================
   ESTADO + PERSISTENCIA
   ============================================================ */
const KEY = 'naturallife_jiyu_v1';

const DEFAULT_STATE: AppState = {
  name: null,
  quiz: null,
  checkins: {},
  milestones: [],
  coupon: false,
  photos: { before: null, after: null },
  iosHintDismissed: false,
};

let S: AppState = loadState();

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed ? Object.assign({}, DEFAULT_STATE, parsed) : { ...DEFAULT_STATE };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch {
    // cupo lleno
  }
}

/* ============================================================
   HELPERS
   ============================================================ */
const $  = (sel: string, el: Document | Element = document): Element | null => el.querySelector(sel);

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function cap(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;
}

function completedDays(): number {
  return Object.values(S.checkins).filter(c => c.pads).length;
}

function reduceMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function keyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function streak(): number {
  const days = Object.keys(S.checkins).filter(k => S.checkins[k].pads).sort();
  if (!days.length) return 0;
  let count = 0;
  const cur = new Date();
  const has = (k: string) => !!(S.checkins[k]?.pads);
  if (!has(keyOf(cur))) {
    cur.setDate(cur.getDate() - 1);
    if (!has(keyOf(cur))) return 0;
  }
  while (has(keyOf(cur))) {
    count++;
    cur.setDate(cur.getDate() - 1);
  }
  return count;
}

function resolveName(): string | null {
  try {
    const p = new URLSearchParams(location.search).get('n');
    if (p) {
      const full = decodeURIComponent(p).trim();
      if (full) { S.name = cap(full); save(); }
    }
  } catch { /* ignorar */ }
  return S.name;
}

/* ============================================================
   ROUTER
   ============================================================ */
type Route = 'home' | 'quiz' | 'ritual' | 'reto' | 'cupon' | 'guia';
let route: Route = 'home';

function go(r: Route): void {
  route = r;
  render();
  window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
}

function render(): void {
  const app = $('#app') as HTMLElement;
  app.innerHTML = '';
  const v = document.createElement('div');
  v.className = 'view';
  const views: Record<Route, () => string> = {
    home: viewHome,
    quiz: viewQuiz,
    ritual: viewRitual,
    reto: viewReto,
    cupon: viewCupon,
    guia: viewGuia,
  };
  v.innerHTML = (views[route] ?? viewHome)();
  app.appendChild(v);
  renderTabbar();
  bind();
  maybeIosHint();
}

/* ============================================================
   TABBAR
   ============================================================ */
const ICONS: Record<string, string> = {
  home:   '<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/>',
  quiz:   '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7v5l3 2"/>',
  ritual: '<path d="M12 3c2 4 5 5 5 9a5 5 0 1 1-10 0c0-4 3-5 5-9z"/>',
  reto:   '<path d="M9 11l3 3L22 4"/><path d="M21 12a9 9 0 1 1-6-8.5"/>',
  cupon:  '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/>',
  lock:   '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};

function renderTabbar(): void {
  const tabs: [Route, string][] = [
    ['home', 'Inicio'],
    ['quiz', 'Diagnóstico'],
    ['ritual', 'Ritual'],
    ['reto', 'Reto'],
    ['cupon', 'Recompensa'],
  ];
  const inner = document.getElementById('tabbar-inner')!;
  inner.innerHTML = tabs.map(([r, lbl]) => {
    const ic = (r === 'cupon' && !S.coupon) ? ICONS['lock'] : ICONS[r];
    return `<button class="tab ${route === r ? 'active' : ''}" data-go="${r}" aria-label="${lbl}">
      <svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg><span>${lbl}</span></button>`;
  }).join('');
}

/* ============================================================
   GOTA DE LUZ (SVG)
   ============================================================ */
function droplet(): string {
  const pct      = Math.min(1, completedDays() / 30);
  const fillY    = 150 - (pct * 108);
  const glowOp   = (0.18 + pct * 0.55).toFixed(2);
  const radiance = (0.35 + pct * 0.65).toFixed(2);
  const textColor = pct < 0.45 ? '#2F6B4F' : '#ffffff';
  const textShadow = pct < 0.45 ? 'none' : '0 1px 6px rgba(31,61,46,.45)';
  return `<div class="droplet-wrap" role="img" aria-label="Tu gota de luz, ${Math.round(pct * 100)} por ciento de radiancia">
    <div class="droplet-glow" style="opacity:${glowOp}"></div>
    <svg viewBox="0 0 100 170" width="148" height="170">
      <defs>
        <linearGradient id="dropFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#bfe6cd"/><stop offset="1" stop-color="#4F9168"/>
        </linearGradient>
        <radialGradient id="hl" cx="0.35" cy="0.32" r="0.5">
          <stop offset="0" stop-color="#ffffff" stop-opacity="0.9"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="dropClip"><path d="M50 8 C50 8 88 64 88 102 a38 42 0 1 1-76 0 C12 64 50 8 50 8 z"/></clipPath>
      </defs>
      <g clip-path="url(#dropClip)">
        <rect x="0" y="0" width="100" height="170" fill="#E6F2EA"/>
        <rect x="0" y="${fillY}" width="100" height="170" fill="url(#dropFill)" style="transition:y 1.1s cubic-bezier(.4,0,.2,1)"/>
        <ellipse cx="34" cy="78" rx="16" ry="22" fill="url(#hl)" opacity="${radiance}"/>
      </g>
      <path d="M50 8 C50 8 88 64 88 102 a38 42 0 1 1-76 0 C12 64 50 8 50 8 z" fill="none" stroke="#9CCBAE" stroke-width="1.5"/>
    </svg>
    <div class="droplet-pct" style="color:${textColor};text-shadow:${textShadow}">${completedDays()}/30</div>
  </div>`;
}

/* ============================================================
   VISTA: HOME
   ============================================================ */
function viewHome(): string {
  const name  = S.name;
  const greet = name ? `Hola, <b>${name}</b> ✨` : `Hola, bienvenida ✨`;
  const sub   = S.quiz
    ? `Tu piel ya tiene un plan. Sigue tu ritual y deja que tu gota de luz brille.`
    : `Empieza por tu diagnóstico de piel — en 1 minuto armamos tu ritual con tus ${CONFIG.productName}.`;
  const done = completedDays();
  const st   = streak();

  const cuponTile = S.coupon
    ? `<button class="tile full" data-go="cupon">
        <div class="ic"><svg viewBox="0 0 24 24">${ICONS['cupon']}</svg></div>
        <div class="tile-body"><h3>Tu 20% OFF está listo 🎁</h3><p>Reclama tu recompensa por terminar el reto.</p></div>
      </button>`
    : `<button class="tile full locked" data-go="cupon">
        <div class="ic"><svg viewBox="0 0 24 24">${ICONS['lock']}</svg></div>
        <div class="tile-body"><h3>Recompensa 20% OFF</h3><p>Te faltan ${Math.max(0, 30 - done)} días para desbloquearla.</p></div>
      </button>`;

  return `
  <div class="home-head">
    <span class="eyebrow">${CONFIG.brand}</span>
    ${droplet()}
    <h1 class="greet">${greet}</h1>
    <p class="subgreet">${sub}</p>
  </div>
  <div class="stats">
    <div class="stat"><div class="num">${done}</div><div class="lbl">de 30 días</div></div>
    <div class="stat"><div class="num">${st}🔥</div><div class="lbl">racha</div></div>
    <div class="stat"><div class="num">${Math.round(done / 30 * 100)}%</div><div class="lbl">radiancia</div></div>
  </div>
  <div class="tiles">
    <button class="tile" data-go="quiz">
      <div class="ic"><svg viewBox="0 0 24 24">${ICONS['quiz']}</svg></div>
      <h3>Diagnóstico</h3><p>${S.quiz ? S.quiz.profile.tag : 'Descubre tu perfil de piel'}</p>
    </button>
    <button class="tile" data-go="ritual">
      <div class="ic"><svg viewBox="0 0 24 24">${ICONS['ritual']}</svg></div>
      <h3>Mi ritual</h3><p>Tu rutina AM y PM personalizada</p>
    </button>
    <button class="tile full" data-go="reto">
      <div class="ic"><svg viewBox="0 0 24 24">${ICONS['reto']}</svg></div>
      <div class="tile-body"><h3>Reto 30 días · Piel de cristal</h3><p>${todayDoneFlag() ? 'Hoy ya está listo ✨ — mira tu avance' : 'Haz tu check-in de hoy'}</p></div>
      ${st > 0 ? `<span class="badge">Racha ${st} 🔥</span>` : ''}
    </button>
    ${cuponTile}
    <button class="tile full" data-go="guia">
      <div class="ic"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z" fill="none" stroke="currentColor"/><path d="M8 9h8M8 13h5"/></svg></div>
      <div class="tile-body"><h3>Cómo usar tus almohadillas</h3><p>Mini guía: qué sí, qué no y errores comunes</p></div>
    </button>
  </div>
  <button class="reset-link" data-reset>Reiniciar mi progreso</button>
  `;
}

function todayDoneFlag(): boolean {
  const c = S.checkins[todayKey()];
  return !!(c?.pads);
}

/* ============================================================
   VISTA: QUIZ
   ============================================================ */
const QUIZ: QuizQuestion[] = [
  { id: 'tipo', q: '¿Cómo sientes tu piel normalmente?',
    opts: [['grasa','Grasa — brilla durante el día'],['seca','Seca — tira o se descama'],['mixta','Mixta — zona T grasa, mejillas secas'],['sensible','Sensible — se irrita o enrojece fácil']] },
  { id: 'preocupacion', q: '¿Qué te gustaría mejorar primero?',
    opts: [['manchas','Manchas y tono desigual'],['textura','Textura áspera'],['luminosidad','Falta de luminosidad'],['poros','Poros visibles'],['lineas','Líneas finas']] },
  { id: 'edad', q: '¿En qué rango de edad estás?',
    opts: [['-24','Menos de 24'],['25-34','25 a 34'],['35-44','35 a 44'],['45+','45 o más']] },
  { id: 'exfolia', q: '¿Exfolias tu piel actualmente?',
    opts: [['seguido','Sí, seguido'],['aveces','A veces'],['nunca','Casi nunca']] },
  { id: 'spf', q: '¿Usas protector solar en el día?',
    opts: [['si','Sí, casi siempre'],['no','No, casi nunca']] },
  { id: 'reactiva', q: '¿Tu piel se irrita o reacciona con facilidad?',
    opts: [['si','Sí, es reactiva'],['no','No, lo tolera bien']] },
];

let quizStep = 0;
let quizAns: Record<string, string> = {};
let retaking = false;

function viewQuiz(): string {
  if (S.quiz && !retaking) return quizResult();
  const step = QUIZ[quizStep];
  const pct  = (quizStep / QUIZ.length) * 100;
  return `
  <span class="eyebrow">Diagnóstico de piel · ${quizStep + 1} de ${QUIZ.length}</span>
  <div style="height:14px"></div>
  <div class="progress"><i style="width:${pct}%"></i></div>
  <div class="q-step">
    <h2 class="q-title">${step.q}</h2>
    <div class="options">
      ${step.opts.map(([v, l]) => `<button class="opt ${quizAns[step.id] === v ? 'sel' : ''}" data-opt="${v}">
        <span class="dot"></span><span>${l}</span></button>`).join('')}
    </div>
    <div class="q-nav">
      ${quizStep > 0 ? `<button class="btn btn-ghost" data-qback>Atrás</button>` : ''}
      <button class="btn btn-primary" data-qnext ${quizAns[step.id] ? '' : 'disabled'}>${quizStep === QUIZ.length - 1 ? 'Ver mi perfil' : 'Siguiente'}</button>
    </div>
  </div>`;
}

function buildProfile(a: Record<string, string>): Profile {
  const typeLabels: Record<string, string> = { grasa: 'grasa', seca: 'seca', mixta: 'mixta', sensible: 'sensible' };
  const goals: Record<string, string>      = { manchas: 'un tono más parejo', textura: 'una textura más suave', luminosidad: 'más luminosidad', poros: 'poros más afinados', lineas: 'una piel más tersa' };

  const typeLabel = typeLabels[a['tipo']] ?? a['tipo'];
  const goal      = goals[a['preocupacion']] ?? a['preocupacion'];
  const tag       = `Piel ${typeLabel} en búsqueda de ${goal}`;

  let freq: string, freqShort: string;
  if (a['tipo'] === 'sensible' || a['tipo'] === 'seca' || a['reactiva'] === 'si') {
    freq = 'Empieza 2–3 veces por semana y sube según la tolere tu piel.'; freqShort = '2–3 veces / semana';
  } else if (a['tipo'] === 'mixta') {
    freq = 'Empieza día por medio y, si la toleras bien, pasa a uso diario.'; freqShort = 'día por medio';
  } else {
    freq = 'Puedes usarlas a diario, preferiblemente en la noche.'; freqShort = 'uso diario (noche)';
  }

  let para = `Tu piel busca ${goal}. `;
  para += a['spf'] === 'no'
    ? 'Como aún no usas protector a diario, este será tu mayor cambio: tras exfoliar, el SPF es lo que sostiene la luminosidad y cuida el tono. '
    : 'Ya usas protector solar — vas con ventaja para sostener tu luminosidad. ';
  para += a['exfolia'] === 'nunca'
    ? 'Empezaremos suave con la exfoliación para que tu piel se adapte sin estrés.'
    : a['exfolia'] === 'seguido'
      ? 'Vamos a ordenar tu exfoliación para que sume sin irritar.'
      : 'Daremos constancia a tu exfoliación para que se note.';

  return { tag, para, freq, freqShort, emphasis: a['preocupacion'], type: a['tipo'] };
}

function quizResult(): string {
  const p = S.quiz!.profile;
  return `
  <span class="eyebrow">Tu perfil de piel</span>
  <div class="card profile-hero" style="margin-top:14px">
    <span style="font-size:2rem">🌿</span>
    <h2 class="tag">${p.tag}</h2>
    <p>${p.para}</p>
    <div class="freq-chip">💧 Frecuencia sugerida: ${p.freq}</div>
  </div>
  <div class="btn-row" style="margin-top:16px">
    <button class="btn btn-primary" data-go="ritual">Ver mi ritual</button>
  </div>
  <button class="btn btn-ghost" style="margin-top:12px" data-retake>Rehacer diagnóstico</button>
  <p style="text-align:center; font-size:.72rem; color:var(--tinta-suave); margin-top:16px">Recomendación orientativa y cosmética, no sustituye consejo dermatológico.</p>
  `;
}

/* ============================================================
   VISTA: RITUAL
   ============================================================ */
let ritualTab: 'am' | 'pm' = 'pm';

function viewRitual(): string {
  const has       = !!S.quiz;
  const p         = has ? S.quiz!.profile : null;
  const freqLine  = has ? p!.freqShort : 'día por medio al inicio';
  const emphasis  = has ? p!.emphasis : 'luminosidad';
  const emphasisNotes: Record<string, string> = {
    manchas:     'Tu foco son las manchas: sé constante con el SPF, ahí está el 80% del resultado.',
    textura:     'Tu foco es la textura: deja que el lado texturizado haga el trabajo, sin presionar.',
    luminosidad: 'Tu foco es la luminosidad: el lado liso sella la esencia y deja el acabado "glass".',
    poros:       'Tu foco son los poros: exfolia suave y constante, sin frotar de más.',
    lineas:      'Tu foco son las líneas finas: hidrata en capas y sella siempre al final.',
  };
  const emphasisNote = emphasisNotes[emphasis] ?? '';

  const am: [string, string][] = [
    ['Limpiador suave', 'Empieza con la piel limpia y fresca.'],
    ['Hidratante ligero', 'Prepara y suaviza antes del sol.'],
    ['Protector solar', 'Obligatorio tras exfoliar: evita manchas y sostiene la luminosidad.'],
  ];
  const pm: [string, string][] = [
    ['Limpiador', 'Retira maquillaje y residuos del día.'],
    ['__PAD__', 'Tu paso estrella con las ' + CONFIG.productName + '.'],
    ['Hidratante', 'Sella la hidratación y termina tu "glass skin".'],
  ];
  const list = ritualTab === 'am' ? am : pm;

  return `
  <span class="eyebrow">Mi ritual</span>
  <h1 class="section-title">Tu rutina de piel de cristal</h1>
  <p class="section-sub">${has ? 'Personalizada para tu ' + p!.tag.toLowerCase() + '.' : 'Este es tu ritual base. Haz tu diagnóstico para personalizarlo.'}</p>
  ${!has ? `<button class="btn btn-soft" data-go="quiz" style="margin-bottom:16px">Personalizar con mi diagnóstico →</button>` : ''}
  <div class="routine-tabs">
    <button class="${ritualTab === 'am' ? 'active' : ''}" data-rt="am">☀️ Mañana</button>
    <button class="${ritualTab === 'pm' ? 'active' : ''}" data-rt="pm">🌙 Noche</button>
  </div>
  <div class="card">
    ${list.map((s, i) => s[0] === '__PAD__' ? padStep(i + 1) : `
      <div class="step"><div class="n">${i + 1}</div><div class="body"><h4>${s[0]}</h4><p>${s[1]}</p></div></div>
    `).join('')}
  </div>
  <div class="card" style="margin-top:16px">
    <span class="eyebrow">Tu énfasis</span>
    <p style="margin-top:8px; font-size:.9rem; color:var(--tinta-suave)">${emphasisNote}</p>
    <div class="freq-chip" style="margin-top:14px">💧 Frecuencia: ${freqLine}</div>
  </div>
  `;
}

function padStep(n: number): string {
  return `<div class="step star"><div class="n">${n}</div><div class="body">
    <h4>Almohadillas JIYU — el doble lado</h4>
    <p>Sobre piel seca o ligeramente húmeda, en movimientos suaves. Evita el contorno de ojos.</p>
    <div class="pad-note">
      <div class="pad-side"><b>Lado texturizado</b><span>Exfolia suave y retira células muertas → textura más suave y tono más parejo.</span></div>
      <div class="pad-side"><b>Lado liso</b><span>Aplica y distribuye la esencia tonificante → hidratación y luminosidad "glass".</span></div>
    </div>
  </div></div>`;
}

/* ============================================================
   VISTA: RETO
   ============================================================ */
const TIPS: [string, string, string][] = [
  ['🤲', 'Técnica correcta', 'Movimientos suaves, sin frotar fuerte. Deja que la textura trabaje y evita siempre el contorno de ojos.'],
  ['☀️', 'Constancia + SPF', 'Exfoliar sin protector mancha. De día, SPF siempre: es lo que sostiene tu luminosidad.'],
  ['💧', 'Hidratación en capas', 'Sella tu esencia con hidratante. Capas finas = efecto "glass skin" real y duradero.'],
  ['📸', 'Tu foto del después', 'Toma tu "ahora" con la misma luz que el día 1. Para mantener resultados: constancia y SPF.'],
];

function currentWeek(): number {
  return Math.min(3, Math.floor(completedDays() / 7));
}

function viewReto(): string {
  const done  = completedDays();
  const tdone = todayDoneFlag();
  const t     = S.checkins[todayKey()] ?? {};
  const tip   = TIPS[currentWeek()];

  const cells = Array.from({ length: 30 }, (_, i) => {
    const milestone = (i + 1 === 7 || i + 1 === 14 || i + 1 === 30);
    const isDone    = i < done;
    return `<div class="cell ${isDone ? 'done' : ''} ${milestone ? 'milestone' : ''}">${milestone ? (i + 1) : (isDone ? '✓' : '')}</div>`;
  }).join('');

  const checkin = tdone
    ? `<div class="card" style="text-align:center">
        <span style="font-size:2rem">🌙</span>
        <h3 style="font-family:'Fraunces'; font-size:1.3rem; margin:8px 0 4px; color:var(--verde-700)">Listo por hoy ✨</h3>
        <p style="color:var(--tinta-suave); font-size:.9rem">Vuelve mañana para sumar tu siguiente día. Tu piel lo agradece.</p>
      </div>`
    : `<div class="card">
        <span class="eyebrow">Check-in de hoy</span>
        <div style="height:6px"></div>
        ${ciRow('pads', '💚', 'Apliqué mis almohadillas JIYU', 'Tu paso clave para contar el día', !!t.pads)}
        ${ciRow('water', '💧', 'Tomé suficiente agua', 'Hidrata desde adentro', !!t.water)}
        ${ciRow('sleep', '😴', 'Dormí bien', 'La piel se repara de noche', !!t.sleep)}
        <button class="btn btn-primary" style="margin-top:16px" data-savecheckin ${t.pads ? '' : 'disabled'}>Guardar mi día</button>
        ${!t.pads ? `<p style="text-align:center;font-size:.74rem;color:var(--tinta-suave);margin-top:10px">Marca tus almohadillas para guardar el día</p>` : ''}
      </div>`;

  return `
  <span class="eyebrow">Reto 30 días</span>
  <h1 class="section-title">Piel de cristal</h1>
  <p class="section-sub">Un gesto al día. Tu avance nunca se pierde, aunque saltes un día.</p>
  <div class="stats" style="margin-top:6px">
    <div class="stat"><div class="num">${done}</div><div class="lbl">días</div></div>
    <div class="stat"><div class="num">${streak()}🔥</div><div class="lbl">racha</div></div>
    <div class="stat"><div class="num">${Math.max(0, 30 - done)}</div><div class="lbl">por llegar</div></div>
  </div>
  ${checkin}
  <div class="card" style="margin-top:16px">
    <span class="eyebrow">Tu camino de 30</span>
    <div style="height:12px"></div>
    <div class="path-grid">${cells}</div>
  </div>
  <div class="card" style="margin-top:16px">
    <span class="eyebrow">Tip de la semana ${currentWeek() + 1}</span>
    <div style="height:12px"></div>
    <div class="tip"><div class="ic">${tip[0]}</div><div class="body"><b>${tip[1]}</b><p>${tip[2]}</p></div></div>
  </div>
  <div class="card" style="margin-top:16px">
    <span class="eyebrow">Antes y después</span>
    <div style="height:6px"></div>
    ${photoBlock()}
  </div>
  `;
}

function ciRow(id: string, emo: string, title: string, sub: string, on: boolean): string {
  return `<div class="checkin-row">
    <div class="ci-label"><span class="emo">${emo}</span><div><b>${title}</b><small>${sub}</small></div></div>
    <button class="toggle ${on ? 'on' : ''}" data-toggle="${id}" role="switch" aria-checked="${on}" aria-label="${title}"></button>
  </div>`;
}

function photoBlock(): string {
  const b = S.photos.before;
  const a = S.photos.after;
  if (b && a) {
    return `<p style="font-size:.84rem;color:var(--tinta-suave);margin-bottom:12px">Desliza para ver tu cambio 👇</p>
      <div class="compare" id="compare">
        <img class="before-img" src="${b}" alt="Antes"/>
        <img class="after-img" src="${a}" alt="Ahora"/>
        <span class="lab l">Día 1</span><span class="lab r">Ahora</span>
        <div class="handle" style="left:50%"></div>
      </div>
      <div class="btn-row" style="margin-top:12px">
        <button class="btn btn-ghost" data-photo="before">Cambiar "antes"</button>
        <button class="btn btn-ghost" data-photo="after">Cambiar "ahora"</button>
      </div>`;
  }
  return `<div class="photo-grid">
    ${photoSlot('before', 'Antes (día 1)', 'Esta es tu base, tu punto de partida ✨', b)}
    ${photoSlot('after', 'Ahora', 'Tu foto del después, cuando quieras ✨', a)}
  </div>`;
}

function photoSlot(id: string, tag: string, empty: string, img: string | null): string {
  return `<div class="photo-slot" data-photo="${id}">
    ${img ? `<img src="${img}" alt="${tag}"/>` : `<div class="empty"><span class="plus">＋</span>${empty}</div>`}
    <span class="tag-min">${tag}</span>
  </div>`;
}

/* ============================================================
   VISTA: CUPÓN
   ============================================================ */
function viewCupon(): string {
  const done = completedDays();
  if (!S.coupon) {
    const falt = Math.max(0, 30 - done);
    return `
    <span class="eyebrow">Recompensa</span>
    <h1 class="section-title">Tu 20% OFF</h1>
    <p class="section-sub">El gran final de tu reto.</p>
    <div class="card locked-box">
      <div class="lockico"><svg viewBox="0 0 24 24">${ICONS['lock']}</svg></div>
      <h2>Sigue tu camino ✨</h2>
      <p>Completa tu reto de 30 días para desbloquear tu recompensa 🎁</p>
      <div class="mini-prog">
        <div class="progress"><i style="width:${done / 30 * 100}%"></i></div>
        <p style="margin-top:10px;font-size:.85rem"><b style="color:var(--verde-700)">${done}/30 días</b> — te faltan ${falt} ${falt === 1 ? 'día' : 'días'}.</p>
      </div>
      <button class="btn btn-primary" style="margin-top:18px" data-go="reto">Ir a mi reto</button>
    </div>`;
  }
  const name = S.name ?? '';
  const msg  = encodeURIComponent(`¡Hola! Soy ${name || 'una clienta'}, terminé mi reto de 30 días con ${CONFIG.brand} y quiero usar mi cupón ${CONFIG.couponCode} 💚`);
  const wa   = `https://wa.me/${CONFIG.whatsappNumber}?text=${msg}`;
  return `
  <span class="eyebrow">¡Reto completado!</span>
  <h1 class="section-title">Te lo ganaste 💚</h1>
  <p class="section-sub">${name ? name + ', tu' : 'Tu'} piel y tu constancia brillaron. Aquí está tu recompensa.</p>
  <div class="ticket">
    <div class="shine"></div>
    <span class="seal">✦ Reto completado</span>
    <div class="big">20% OFF<small>en tu próxima compra</small></div>
    <div class="code-box">
      <span class="code">${CONFIG.couponCode}</span>
      <button data-copy="${CONFIG.couponCode}">Copiar código</button>
    </div>
    ${CONFIG.validity ? `<p class="valid">Válido por ${CONFIG.validity}</p>` : ''}
    <a class="btn wa-btn" href="${wa}" target="_blank" rel="noopener">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15l-1.3 4.7 4.8-1.3A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.8.7.7-2.7-.2-.3A8 8 0 1 1 12 20zm4.4-6c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.5.1-.6.8-.8 1-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.6-1.2.1-.1 0-.3 0-.4l-.7-1.7c-.2-.5-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-1 2.3 5.3 5.3 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c2.7 1.1 2.7.7 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>
      Reclamar por WhatsApp
    </a>
  </div>
  <button class="btn btn-ghost" style="margin-top:16px" data-go="home">Volver al inicio</button>
  `;
}

/* ============================================================
   VISTA: GUÍA
   ============================================================ */
function viewGuia(): string {
  return `
  <span class="eyebrow">Mini guía</span>
  <h1 class="section-title">Cómo usar tus almohadillas</h1>
  <p class="section-sub">Lo esencial para sacarles el máximo, sin errores.</p>
  <div class="card">
    <div class="do-grid">
      <div class="do-col yes"><h4>Qué sí ✓</h4><ul>
        <li>Movimientos suaves, sin presionar</li>
        <li>Lado texturizado para exfoliar, liso para sellar</li>
        <li>SPF todos los días después de exfoliar</li>
        <li>Hidratar al terminar</li>
        <li>Constancia según tu frecuencia</li>
      </ul></div>
      <div class="do-col no"><h4>Qué no ✕</h4><ul>
        <li>No frotar fuerte ni "restregar"</li>
        <li>No usar sobre piel irritada o con heridas</li>
        <li>No pasar por el contorno de ojos</li>
        <li>No excederte en la frecuencia</li>
        <li>No saltarte el protector de día</li>
      </ul></div>
    </div>
  </div>
  <div class="card" style="margin-top:16px">
    <span class="eyebrow">Recuerda</span>
    <p style="margin-top:8px;font-size:.88rem;color:var(--tinta-suave)">Resultados cosméticos: una piel de apariencia más luminosa, de textura más suave y tono más parejo. Si sientes ardor o molestia, espacia el uso.</p>
  </div>
  <button class="btn btn-ghost" style="margin-top:16px" data-go="home">Volver al inicio</button>
  `;
}

/* ============================================================
   EVENTOS (delegación)
   ============================================================ */
function bind(): void {
  document.querySelectorAll<HTMLElement>('[data-go]').forEach(el => el.addEventListener('click', () => {
    const r = el.dataset['go'] as Route;
    if (r === 'quiz') retaking = false;
    go(r);
  }));

  document.querySelectorAll<HTMLElement>('[data-opt]').forEach(el => el.addEventListener('click', () => {
    quizAns[QUIZ[quizStep].id] = el.dataset['opt']!;
    render();
  }));

  const qn = $('[data-qnext]') as HTMLButtonElement | null;
  if (qn) qn.addEventListener('click', () => {
    if (quizStep < QUIZ.length - 1) { quizStep++; render(); }
    else { const profile = buildProfile(quizAns); S.quiz = { answers: { ...quizAns }, profile }; save(); retaking = false; render(); }
  });

  const qb = $('[data-qback]');
  if (qb) qb.addEventListener('click', () => { if (quizStep > 0) { quizStep--; render(); } });

  const rt = $('[data-retake]');
  if (rt) rt.addEventListener('click', () => { retaking = true; quizStep = 0; quizAns = {}; render(); });

  document.querySelectorAll<HTMLElement>('[data-rt]').forEach(el => el.addEventListener('click', () => {
    ritualTab = el.dataset['rt'] as 'am' | 'pm';
    render();
  }));

  document.querySelectorAll<HTMLElement>('[data-toggle]').forEach(el => el.addEventListener('click', () => {
    const k  = todayKey();
    const c  = S.checkins[k] ?? {};
    const id = el.dataset['toggle'] as keyof CheckinDay;
    c[id] = !c[id];
    S.checkins[k] = c;
    save();
    render();
  }));

  const sc = $('[data-savecheckin]');
  if (sc) sc.addEventListener('click', saveCheckin);

  document.querySelectorAll<HTMLElement>('[data-photo]').forEach(el => el.addEventListener('click', () => pickPhoto(el.dataset['photo'] as 'before' | 'after')));

  const cmp = document.getElementById('compare');
  if (cmp) initCompare(cmp);

  const cp = $('[data-copy]') as HTMLButtonElement | null;
  if (cp) cp.addEventListener('click', () => {
    const code = cp.dataset['copy']!;
    navigator.clipboard?.writeText(code)
      .then(() => { cp.textContent = '¡Copiado!'; toast('Código copiado ✨'); setTimeout(() => cp.textContent = 'Copiar código', 1800); })
      .catch(() => { fallbackCopy(code); cp.textContent = '¡Copiado!'; setTimeout(() => cp.textContent = 'Copiar código', 1800); });
  });

  const rs = $('[data-reset]');
  if (rs) rs.addEventListener('click', () => {
    if (confirm('¿Reiniciar todo tu progreso? Esto borra tu diagnóstico, check-ins y fotos.')) {
      localStorage.removeItem(KEY);
      S = { ...DEFAULT_STATE };
      quizStep = 0;
      quizAns  = {};
      resolveName();
      go('home');
    }
  });

  document.querySelectorAll<HTMLElement>('.tab').forEach(el => el.addEventListener('click', () => go(el.dataset['go'] as Route)));
}

function saveCheckin(): void {
  const k = todayKey();
  const c = S.checkins[k] ?? {};
  if (!c.pads) return;
  S.checkins[k] = c;
  save();
  const done = completedDays();
  render();
  ([7, 14, 30] as const).forEach(m => {
    if (done >= m && !S.milestones.includes(m)) {
      S.milestones.push(m);
      save();
      if (m === 30) { S.coupon = true; save(); }
      celebrate(m);
    }
  });
}

/* ============================================================
   FOTOS: comprimir y guardar
   ============================================================ */
function pickPhoto(which: 'before' | 'after'): void {
  const inp = document.createElement('input');
  inp.type    = 'file';
  inp.accept  = 'image/*';
  inp.capture = 'environment';
  inp.onchange = () => {
    const f = inp.files?.[0];
    if (!f) return;
    compress(f, dataUrl => { S.photos[which] = dataUrl; save(); render(); });
  };
  inp.click();
}

function compress(file: File, cb: (dataUrl: string) => void): void {
  const r = new FileReader();
  r.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 1000;
      let { width: w, height: h } = img;
      if (w > h && w > max) { h = h * max / w; w = max; }
      else if (h > max) { w = w * max / h; h = max; }
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      cv.getContext('2d')!.drawImage(img, 0, 0, w, h);
      try { cb(cv.toDataURL('image/jpeg', 0.8)); }
      catch { alert('No pudimos procesar la foto, intenta con otra.'); }
    };
    img.src = r.result as string;
  };
  r.readAsDataURL(file);
}

function initCompare(el: HTMLElement): void {
  const handle = el.querySelector<HTMLElement>('.handle')!;
  const after  = el.querySelector<HTMLElement>('.after-img')!;
  const move   = (clientX: number) => {
    const rect = el.getBoundingClientRect();
    const x    = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    handle.style.left       = `${x * 100}%`;
    after.style.clipPath    = `inset(0 0 0 ${x * 100}%)`;
  };
  let drag = false;
  el.addEventListener('mousedown',  e => { drag = true; move(e.clientX); });
  el.addEventListener('touchstart', e => { drag = true; move(e.touches[0].clientX); }, { passive: true });
  window.addEventListener('mousemove',  e => { if (drag) move(e.clientX); });
  el.addEventListener('touchmove', e => { if (drag) { if (e.cancelable) e.preventDefault(); move(e.touches[0].clientX); } }, { passive: false });
  window.addEventListener('mouseup',  () => drag = false);
  window.addEventListener('touchend', () => drag = false);
}

/* ============================================================
   CELEBRACIÓN (modal + confetti)
   ============================================================ */
function celebrate(m: 7 | 14 | 30): void {
  const msgs: Record<number, [string, string, string]> = {
    7:  ['🌱', '¡7 días!',  'Tu constancia ya se nota. Tu gota empieza a brillar.'],
    14: ['🌿', '¡14 días!', 'Mitad del camino. Sigue así, tu piel lo está sintiendo.'],
    30: ['✨', '¡30 días!', 'Completaste tu reto de piel de cristal. Tu recompensa te espera 🎁'],
  };
  const [em, title, body] = msgs[m];
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal"><div class="em">${em}</div><h3>${title}</h3><p>${body}</p>
    <button class="btn btn-primary" data-close>${m === 30 ? 'Ver mi recompensa 🎁' : 'Seguir brillando'}</button></div>`;
  document.body.appendChild(bg);
  bg.querySelector('[data-close]')!.addEventListener('click', () => { bg.remove(); if (m === 30) go('cupon'); });
  bg.addEventListener('click', e => { if (e.target === bg) { bg.remove(); if (m === 30) go('cupon'); } });
  confetti();
}

function confetti(): void {
  if (reduceMotion()) return;
  const cv  = document.getElementById('confetti') as HTMLCanvasElement;
  const ctx = cv.getContext('2d')!;
  cv.width  = innerWidth;
  cv.height = innerHeight;
  const colors = ['#4F9168', '#9CCBAE', '#E6F2EA', '#2F6B4F', '#ffffff'];
  const P = Array.from({ length: 90 }, () => ({
    x: Math.random() * cv.width,
    y: -20 - Math.random() * cv.height * 0.4,
    r: 5 + Math.random() * 7,
    c: colors[Math.floor(Math.random() * colors.length)],
    vy: 1.5 + Math.random() * 2.5,
    vx: -1 + Math.random() * 2,
    rot: Math.random() * 6.28,
    vr: -0.1 + Math.random() * 0.2,
  }));
  let t = 0;
  (function frame() {
    t++;
    ctx.clearRect(0, 0, cv.width, cv.height);
    P.forEach(p => {
      p.y += p.vy; p.x += p.vx; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 6.28);
      ctx.fill(); ctx.restore();
    });
    if (t < 180) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, cv.width, cv.height);
  })();
}

/* ============================================================
   MISC: toast, copy fallback, iOS hint
   ============================================================ */
function toast(msg: string): void {
  const t = document.createElement('div');
  t.className   = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function fallbackCopy(text: string): void {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch { /* ignorar */ }
  ta.remove();
}

function maybeIosHint(): void {
  if (S.iosHintDismissed) return;
  const isIos     = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone
    || window.matchMedia('(display-mode: standalone)').matches;
  if (!isIos || standalone || document.querySelector('.ios-hint')) return;
  const h = document.createElement('div');
  h.className = 'ios-hint';
  h.innerHTML = `<span>📲</span><span><b>Tip:</b> toca <b>Compartir</b> y "Agregar a inicio" para tenerla como appcita.</span><button>Ok</button>`;
  document.body.appendChild(h);
  h.querySelector('button')!.addEventListener('click', () => { S.iosHintDismissed = true; save(); h.remove(); });
}

/* ============================================================
   INIT
   ============================================================ */
resolveName();
render();
window.addEventListener('resize', () => {
  const cv = document.getElementById('confetti') as HTMLCanvasElement | null;
  if (cv) { cv.width = innerWidth; cv.height = innerHeight; }
});
