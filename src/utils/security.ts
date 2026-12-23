/**
 * Segurança das contas: senhas guardadas só como hash (SHA-256 com sal e
 * várias rodadas) e bloqueio temporário após muitas tentativas erradas.
 *
 * Tudo roda no navegador porque o app ainda não tem servidor; com o banco de
 * dados real, a verificação deve ir para o back-end.
 */

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** SHA-256 de bytes; síncrono para caber no fluxo de login atual. */
function sha256(data: Uint8Array): Uint8Array {
  const len = data.length;
  const padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
  padded.set(data);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((len * 8) / 0x100000000));
  view.setUint32(padded.length - 4, (len * 8) >>> 0);

  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  h.forEach((v, i) => ov.setUint32(i * 4, v));
  return out;
}

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const ROUNDS = 2000;
const PREFIX = 'h1$';

function derive(password: string, salt: string) {
  const enc = new TextEncoder();
  let digest = sha256(enc.encode(`${salt}:${password}`));
  const saltBytes = enc.encode(salt);
  const buf = new Uint8Array(32 + saltBytes.length);
  for (let i = 1; i < ROUNDS; i++) {
    buf.set(digest);
    buf.set(saltBytes, 32);
    digest = sha256(buf);
  }
  return toHex(digest);
}

function randomSalt() {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return toHex(b);
}

export const isHashed = (stored: string) => stored.startsWith(PREFIX);

/** Gera o valor guardado: `h1$<sal>$<hash>`. A senha em si nunca é salva. */
export function hashPassword(password: string) {
  const salt = randomSalt();
  return `${PREFIX}${salt}$${derive(password, salt)}`;
}

/** Confere a senha. Aceita também o formato antigo (texto puro) para migrar dados já salvos. */
export function verifyPassword(password: string, stored: string) {
  if (!isHashed(stored)) return password === stored;
  const [, salt, hash] = stored.split('$');
  const got = derive(password, salt);
  // comparação em tempo constante
  let diff = got.length ^ hash.length;
  for (let i = 0; i < Math.min(got.length, hash.length); i++) diff |= got.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

/** Força da senha de 0 a 4, para o medidor no cadastro. */
export function passwordStrength(pw: string) {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[a-zA-Z]/.test(pw) && /\d/.test(pw)) score++;
  if (/[^a-zA-Z0-9]/.test(pw) || (/[a-z]/.test(pw) && /[A-Z]/.test(pw))) score++;
  if (/^(\d)\1+$|^(1234|12345|123456|senha|password)/i.test(pw)) score = Math.min(score, 1);
  return score;
}

export const STRENGTH_LABEL = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'];

/* Bloqueio por tentativas erradas */

const ATTEMPTS_KEY = 'pratello:v2:attempts';
export const MAX_ATTEMPTS = 5;
export const LOCK_MS = 5 * 60_000;

type Attempts = Record<string, { fails: number; until?: number }>;

const readAttempts = (): Attempts => {
  try {
    return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) ?? '{}') as Attempts;
  } catch {
    return {};
  }
};
const writeAttempts = (a: Attempts) => {
  try {
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(a));
  } catch {
    /* armazenamento cheio ou bloqueado */
  }
};

/** Segundos que ainda faltam de bloqueio (0 = liberado). */
export function lockedFor(key: string) {
  const until = readAttempts()[key]?.until ?? 0;
  return until > Date.now() ? Math.ceil((until - Date.now()) / 1000) : 0;
}

/** Registra uma senha errada; devolve quantas tentativas restam (0 = bloqueou agora). */
export function registerFailure(key: string) {
  const all = readAttempts();
  const cur = all[key] && !(all[key].until && all[key].until! <= Date.now()) ? all[key] : { fails: 0 };
  const fails = cur.fails + 1;
  all[key] = fails >= MAX_ATTEMPTS ? { fails, until: Date.now() + LOCK_MS } : { fails };
  writeAttempts(all);
  return Math.max(0, MAX_ATTEMPTS - fails);
}

export function clearAttempts(key: string) {
  const all = readAttempts();
  if (!(key in all)) return;
  delete all[key];
  writeAttempts(all);
}

export const lockMessage = (seconds: number) =>
  `Muitas tentativas erradas. Por segurança, o acesso está bloqueado por ${Math.ceil(seconds / 60)} min.`;

export const failMessage = (base: string, left: number) =>
  left === 0 ? lockMessage(LOCK_MS / 1000) : left <= 2 ? `${base} Restam ${left} tentativa${left > 1 ? 's' : ''}.` : base;
