// Comprime audio a 4 bits por muestra para el puerto de enlace: 12 583 muestras por segundo, dos pulsos por muestra. Cada medio byte cambia el nivel (0 a 200) segun lo grande que fue el cambio anterior.
export const ESTADOS = 16, MITAD = 100, REPOSO = 200;
const PASO = Array.from({length: ESTADOS}, (_, s) => 4 * 17 ** (s / 15)), CAMBIA = [-1, -1, -1, 0, 1, 2, 3, 5];
export const DELTA = new Int16Array(256), SIGUE = new Uint8Array(256);
for (let s = 0; s < 16; s++) for (let n = 0; n < 16; n++) { const m = n & 7, d = Math.round(PASO[s] * (2 * m + 1) / 8); DELTA[s << 4 | n] = n & 8 ? -d : d; SIGUE[s << 4 | n] = Math.max(0, Math.min(15, s + CAMBIA[m])) << 4; }
// x: niveles buscados. Prueba varios caminos a la vez y se queda con el que suena mas parecido. forma: cuanto ruido se manda a los agudos
export function comprime(x, {ancho = 12, desde = MITAD, estado = 0, forma = .5} = {}) {
  const N = x.length, W = ancho, C = W * 16; let P = new Float64Array(W), S = new Uint8Array(W), E = new Float64Array(W), J = new Float64Array(W), k = 1; P[0] = desde; S[0] = estado;
  const padre = new Uint8Array(N * W), nib = new Uint8Array(N * W), cp = new Float64Array(C), cs = new Uint8Array(C), ce = new Float64Array(C), cj = new Float64Array(C), cq = new Uint8Array(C), cn = new Uint8Array(C);
  for (let i = 0; i < N; i++) {
    let m = 0; for (let a = 0; a < k; a++) for (let n = 0; n < 16; n++) { const j = S[a] | n, p = P[a] + DELTA[j]; if (p < 0 || p > 200) continue; const e = p - x[i], w = e + forma * E[a]; cp[m] = p; cs[m] = SIGUE[j]; ce[m] = e; cj[m] = J[a] + w * w; cq[m] = a; cn[m++] = n; }
    // los mejores, sin repetir el mismo nivel y estado
    let t = 0; const usados = []; while (t < W) { let b = -1; for (let c = 0; c < m; c++) if (cj[c] >= 0 && (b < 0 || cj[c] < cj[b])) b = c; if (b < 0) break; const id = cp[b] << 8 | cs[b]; if (!usados.includes(id)) { usados.push(id); P[t + 0] = P[t]; nuevoP[t] = cp[b]; nuevoS[t] = cs[b]; nuevoE[t] = ce[b]; nuevoJ[t] = cj[b]; padre[i * W + t] = cq[b]; nib[i * W + t] = cn[b]; t++; } cj[b] = -1; }
    k = t; const base = nuevoJ[0]; for (let a = 0; a < k; a++) { P[a] = nuevoP[a]; S[a] = nuevoS[a]; E[a] = nuevoE[a]; J[a] = nuevoJ[a] - base; }
  }
  const out = new Uint8Array(N); let a = 0; for (let i = N - 1; i >= 0; i--) { out[i] = nib[i * W + a]; a = padre[i * W + a]; } return out;
}
const nuevoP = new Float64Array(64), nuevoS = new Uint8Array(64), nuevoE = new Float64Array(64), nuevoJ = new Float64Array(64);
export function descomprime(n, desde = MITAD, estado = 0) { let p = desde, s = estado; return Float64Array.from(n, v => { const j = s | v; p += DELTA[j]; s = SIGUE[j]; return p; }); }
// Dos medios bytes por byte: primero el alto
export const junta = n => Uint8Array.from({length: n.length >> 1}, (_, i) => n[2 * i] << 4 | n[2 * i + 1]);
export const TABLAS_SONIDO = Uint8Array.from([...DELTA].map(v => v & 255).concat([...SIGUE]));
