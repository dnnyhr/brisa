// Lo que usan varias partes del núcleo.
// Huella de 16 bits, nunca cero: dice si lo que recuerda la calculadora sigue siendo de estos datos
export const huella = v => { let h = 0x811C9DC5; for (const c of JSON.stringify(v)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return (h ^ h >>> 16) & 65535 | 1; };
export const codificador = arte => s => [...s].map(c => { const k = arte.letras.indexOf(c); if (k < 0) throw Error(`Brisa no puede mostrar «${c}».`); return k; });
