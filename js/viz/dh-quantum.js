/* dh-quantum.js — tiny complex-matrix engine for the Deutsch–Hayden page.
 *
 * Implements the Heisenberg-picture descriptor formalism of the paper for
 * networks of up to ~6 qubits: each qubit Q_a is a triple of 2^n × 2^n
 * Hermitian matrices q_a = (q_ax, q_ay, q_az) (paper eq. (1)), starting in the
 * clean slot form 1^(a-1) ⊗ σ ⊗ 1^(n-a) (eq. (5)); gates conjugate the
 * descriptors, q(t+1) = U† q U (eq. (7)); the fixed Heisenberg state is
 * |0,…,0⟩ so every expectation value is just the matrix element ⟨0…0|A|0…0⟩
 * (eq. (6)). All visual modules compute their readouts from this engine —
 * nothing is faked.
 *
 * Not a visualization module itself: no default export used by the
 * dispatcher; imported by the dh-* viz modules.
 */

/* ---------- complex matrices (dense, row-major, Float64) ---------- */

export function zeros(d) {
  return { d, re: new Float64Array(d * d), im: new Float64Array(d * d) };
}

export function ident(d) {
  const m = zeros(d);
  for (let i = 0; i < d; i++) m.re[i * d + i] = 1;
  return m;
}

export function clone(a) {
  return { d: a.d, re: a.re.slice(), im: a.im.slice() };
}

export function add(a, b) {
  const m = zeros(a.d);
  for (let i = 0; i < a.re.length; i++) {
    m.re[i] = a.re[i] + b.re[i];
    m.im[i] = a.im[i] + b.im[i];
  }
  return m;
}

export function sub(a, b) {
  const m = zeros(a.d);
  for (let i = 0; i < a.re.length; i++) {
    m.re[i] = a.re[i] - b.re[i];
    m.im[i] = a.im[i] - b.im[i];
  }
  return m;
}

/* scale by complex scalar (sr + i·si) */
export function scale(a, sr, si = 0) {
  const m = zeros(a.d);
  for (let i = 0; i < a.re.length; i++) {
    m.re[i] = sr * a.re[i] - si * a.im[i];
    m.im[i] = sr * a.im[i] + si * a.re[i];
  }
  return m;
}

export function mul(a, b) {
  const d = a.d;
  const m = zeros(d);
  for (let i = 0; i < d; i++) {
    for (let k = 0; k < d; k++) {
      const ar = a.re[i * d + k], ai = a.im[i * d + k];
      if (ar === 0 && ai === 0) continue;
      for (let j = 0; j < d; j++) {
        const br = b.re[k * d + j], bi = b.im[k * d + j];
        m.re[i * d + j] += ar * br - ai * bi;
        m.im[i * d + j] += ar * bi + ai * br;
      }
    }
  }
  return m;
}

export function dagger(a) {
  const d = a.d;
  const m = zeros(d);
  for (let i = 0; i < d; i++)
    for (let j = 0; j < d; j++) {
      m.re[j * d + i] = a.re[i * d + j];
      m.im[j * d + i] = -a.im[i * d + j];
    }
  return m;
}

export function tensor(a, b) {
  const da = a.d, db = b.d, d = da * db;
  const m = zeros(d);
  for (let i = 0; i < da; i++)
    for (let j = 0; j < da; j++) {
      const ar = a.re[i * da + j], ai = a.im[i * da + j];
      if (ar === 0 && ai === 0) continue;
      for (let k = 0; k < db; k++)
        for (let l = 0; l < db; l++) {
          const br = b.re[k * db + l], bi = b.im[k * db + l];
          m.re[(i * db + k) * d + (j * db + l)] = ar * br - ai * bi;
          m.im[(i * db + k) * d + (j * db + l)] = ar * bi + ai * br;
        }
    }
  return m;
}

export function maxAbsDiff(a, b) {
  let m = 0;
  for (let i = 0; i < a.re.length; i++) {
    const dr = Math.abs(a.re[i] - b.re[i]);
    const di = Math.abs(a.im[i] - b.im[i]);
    if (dr > m) m = dr;
    if (di > m) m = di;
  }
  return m;
}

/* ⟨0…0|A|0…0⟩ — real part (all our expectations of Hermitian A are real).
 * In the paper's convention the state in which a qubit "holds 0" is the
 * q_z = −1 eigenstate (eq. (4): ẑ = (1+q_z)/2 projects onto "holds 1"), and
 * with σ_z = diag(1,−1) that is the LAST basis vector of each 2-dim slot, so
 * |0,…,0⟩ is the last basis vector of the full space. */
export function expect(a) {
  return a.re[a.re.length - 1];
}

/* ---------- Pauli matrices (2×2) ---------- */

function pauli2() {
  const sx = zeros(2), sy = zeros(2), sz = zeros(2);
  sx.re[1] = 1; sx.re[2] = 1;
  sy.im[1] = -1; sy.im[2] = 1;
  sz.re[0] = 1; sz.re[3] = -1;
  return { sx, sy, sz, i2: ident(2) };
}
const P2 = pauli2();

/* ---------- network of n qubits ---------- */

export function makeNetwork(n) {
  const q = [];
  for (let a = 0; a < n; a++) {
    const slot = (s) => {
      let m = null;
      for (let k = 0; k < n; k++) {
        const piece = k === a ? s : P2.i2;
        m = m === null ? piece : tensor(m, piece);
      }
      return m;
    };
    q.push({ x: slot(P2.sx), y: slot(P2.sy), z: slot(P2.sz) });
  }
  return { n, d: 1 << n, q };
}

export function cloneNetwork(net) {
  return {
    n: net.n,
    d: net.d,
    q: net.q.map((t) => ({ x: clone(t.x), y: clone(t.y), z: clone(t.z) })),
  };
}

/* conjugate every descriptor by U: q → U† q U  (eq. (7)); descriptors of
 * qubits U does not act on commute with U and provably come out unchanged —
 * the modules verify that numerically rather than assuming it. */
export function applyU(net, U) {
  const Ud = dagger(U);
  for (const t of net.q) {
    t.x = mul(Ud, mul(t.x, U));
    t.y = mul(Ud, mul(t.y, U));
    t.z = mul(Ud, mul(t.z, U));
  }
}

/* ---------- the paper's gates ---------- */

/* not on qubit k: U = q_kx (eq. (12)) */
export function gateNot(net, k) {
  applyU(net, net.q[k].x);
}

/* square-root-of-not on k (eq. (14) is its descriptor effect): rotation by
 * π/2 about x, i.e. U = exp(-i π/4 q_kx) */
export function gateSqrtNot(net, k) {
  gateRx(net, k, Math.PI / 2);
}

/* rotation through θ about the x-axis of qubit k. The descriptor effect is
 * eq. (18): (q_kx, q_ky cosθ + q_kz sinθ, q_kz cosθ − q_ky sinθ); the
 * conjugating unitary achieving exactly that sense is U = e^{iθ/2 q_kx}
 * = cos(θ/2)·1 + i sin(θ/2)·q_kx (since q_kx² = 1), applied as q → U† q U. */
export function gateRx(net, k, theta) {
  const c = Math.cos(theta / 2), s = Math.sin(theta / 2);
  const U = add(scale(ident(net.d), c), scale(net.q[k].x, 0, s));
  applyU(net, U);
}

/* rotation about the z-axis of qubit k (used by the EPR network as
 * described in the plain-language text; the printed network uses R_x — both
 * are the paper's R_n(θ) family, eq. (17)). */
export function gateRz(net, k, theta) {
  const c = Math.cos(theta / 2), s = Math.sin(theta / 2);
  const U = add(scale(ident(net.d), c), scale(net.q[k].z, 0, s));
  applyU(net, U);
}

/* Hadamard on k (eq. (19)): rotation by π about (x+z)/√2, U = -i(q_kx+q_kz)/√2
 * (global phase is irrelevant under conjugation). */
export function gateH(net, k) {
  const U = scale(add(net.q[k].x, net.q[k].z), Math.SQRT1_2);
  applyU(net, U);
}

/* cnot with target k, control l (eq. (15)):
 * U = (1 − q_lz)/2 · 1  +  (1 + q_lz)/2 · q_kx   — pieces commute. */
export function gateCnot(net, k, l) {
  const I = ident(net.d);
  const A = sub(I, net.q[l].z);
  const B = mul(net.q[k].x, add(I, net.q[l].z));
  applyU(net, scale(add(A, B), 0.5));
}

/* Bell gate on (k,l): per Fig. 1 it is cnot (target k, control l) followed by
 * H on l — reproduces eq. (20). Its inverse is H on l then cnot (eq. (21)). */
export function gateBell(net, k, l) {
  gateCnot(net, k, l);
  gateH(net, l);
}
export function gateBellInv(net, k, l) {
  gateH(net, l);
  gateCnot(net, k, l);
}

/* the teleportation correction T on qubits (k,l,m) — eq. (33), applied
 * directly as the paper writes it (all factors commute: distinct qubits). */
export function gateT(net, k, l, m) {
  const K = net.q[k], L = net.q[l], M = net.q[m];
  const nk = {
    x: scale(mul(K.x, M.x), -1),
    y: scale(mul(K.y, M.x), -1),
    z: clone(K.z),
  };
  const nl = {
    x: mul(K.z, mul(L.x, M.z)),
    y: mul(K.z, mul(L.y, M.z)),
    z: clone(L.z),
  };
  const nm = {
    x: scale(mul(L.z, M.x), -1),
    y: mul(K.z, mul(L.z, M.y)),
    z: scale(mul(K.z, M.z), -1),
  };
  net.q[k] = nk; net.q[l] = nl; net.q[m] = nm;
}

/* ---------- readouts ---------- */

/* Bloch (expectation) vector of qubit k: everything any measurement on Q_k
 * ALONE can reveal (paper §4, eq. (26)). */
export function blochVector(net, k) {
  const t = net.q[k];
  return [expect(t.x), expect(t.y), expect(t.z)];
}

/* expectation of ẑ_k = (1 + q_kz)/2 — probability that Q_k reads 1 (eq. (4)) */
export function probOne(net, k) {
  return 0.5 * (1 + expect(net.q[k].z));
}

/* all 9 pair correlations ⟨q_ai q_bj⟩ — everything a JOINT measurement of the
 * pair (a,b) can reveal, beyond the two Bloch vectors. */
export function pairCorrelations(net, a, b) {
  const A = net.q[a], B = net.q[b];
  const out = [];
  for (const i of ["x", "y", "z"])
    for (const j of ["x", "y", "z"]) out.push(expect(mul(A[i], B[j])));
  return out;
}

/* ---------- Pauli decomposition (live symbolic readout) ----------
 * Any 2^n×2^n matrix is a unique combination of tensor products of
 * {1, σx, σy, σz}. Returns sparse terms [{coef:{re,im}, labels:[0..3 per
 * slot]}], coefficients below `eps` dropped. Used to print descriptors the
 * way the paper prints eqs. (13)–(34).
 */
const PAULI_LIST = [null, P2.sx, P2.sy, P2.sz]; // index 0 = identity

export function pauliDecompose(A, n, eps = 1e-9) {
  const d = 1 << n;
  const terms = [];
  const labels = new Array(n).fill(0);
  const rec = (slot, P) => {
    if (slot === n) {
      // coef = Tr(P† A)/d ; P is Hermitian so P† = P; Tr(P A) = Σ_ij P_ij A_ji
      let cr = 0, ci = 0;
      for (let i = 0; i < d; i++)
        for (let j = 0; j < d; j++) {
          const pr = P.re[i * d + j], pi = P.im[i * d + j];
          if (pr === 0 && pi === 0) continue;
          const ar = A.re[j * d + i], ai = A.im[j * d + i];
          cr += pr * ar - pi * ai;
          ci += pr * ai + pi * ar;
        }
      cr /= d; ci /= d;
      if (Math.abs(cr) > eps || Math.abs(ci) > eps) {
        terms.push({ coef: { re: cr, im: ci }, labels: labels.slice() });
      }
      return;
    }
    for (let s = 0; s < 4; s++) {
      labels[slot] = s;
      const piece = s === 0 ? P2.i2 : PAULI_LIST[s];
      rec(slot + 1, P === null ? piece : tensor(P, piece));
    }
  };
  rec(0, null);
  return terms;
}

/* Format a decomposition as TeX. slotNames like ["1","2",…] label σ's.
 * trim: drop slots that are identity in EVERY term (keeps EPR readouts short).
 */
export function termsToTex(terms, { maxTerms = 6 } = {}) {
  if (!terms.length) return "0";
  const SIG = ["\\hat 1", "\\hat\\sigma_x", "\\hat\\sigma_y", "\\hat\\sigma_z"];
  const fmtCoef = (c) => {
    const re = c.re, im = c.im;
    const near = (v, t) => Math.abs(v - t) < 1e-6;
    if (near(im, 0)) {
      if (near(re, 1)) return "+";
      if (near(re, -1)) return "-";
      return (re >= 0 ? "+" : "-") + trimNum(Math.abs(re));
    }
    if (near(re, 0)) {
      if (near(im, 1)) return "+i\\,";
      if (near(im, -1)) return "-i\\,";
      return (im >= 0 ? "+" : "-") + trimNum(Math.abs(im)) + "i\\,";
    }
    return `+(${trimNum(re)}${im >= 0 ? "+" : "-"}${trimNum(Math.abs(im))}i)`;
  };
  const parts = [];
  const shown = terms.slice(0, maxTerms);
  for (const t of shown) {
    const body = t.labels.map((s) => SIG[s]).join("\\otimes ");
    const allId = t.labels.every((s) => s === 0);
    parts.push(fmtCoef(t.coef) + (allId ? "\\hat 1" : body));
  }
  let tex = parts.join(" ");
  if (tex.startsWith("+")) tex = tex.slice(1);
  if (terms.length > maxTerms) tex += `\\;+\\;${terms.length - maxTerms}\\text{ more}`;
  return tex;
}

function trimNum(v) {
  const r = Math.round(v * 1000) / 1000;
  return String(r);
}

/* Render TeX into an element with the vendored KaTeX (throws nothing; falls
 * back to plain text). */
export function renderTex(el, tex, display = false) {
  if (typeof window !== "undefined" && window.katex) {
    try {
      window.katex.render(tex, el, { displayMode: display, throwOnError: false, strict: "ignore" });
      return;
    } catch (_) { /* fall through */ }
  }
  el.textContent = tex;
}

/* Does the network built by buildFn(param) give qubit k a descriptor that
 * depends on the parameter? Compares two parameter values matrix-wise. */
export function dependsOn(buildA, buildB, k) {
  const a = buildA(), b = buildB();
  const qa = a.q[k], qb = b.q[k];
  const dm = Math.max(maxAbsDiff(qa.x, qb.x), maxAbsDiff(qa.y, qb.y), maxAbsDiff(qa.z, qb.z));
  const ba = blochVector(a, k), bb = blochVector(b, k);
  const dbl = Math.max(...ba.map((v, i) => Math.abs(v - bb[i])));
  return { matrix: dm > 1e-9, bloch: dbl > 1e-9 };
}
