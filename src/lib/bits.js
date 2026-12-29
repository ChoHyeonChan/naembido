// 비트 단위로 쓰고 읽는다. 손글씨 좌표를 주소 뒤에 짧게 담으려고 만들었다.

export class BitWriter {
  #bytes = [];
  #cur = 0;
  #n = 0;

  put(value, width) {
    if (!Number.isInteger(value) || value < 0 || value >= 2 ** width) {
      throw new RangeError(`${width}비트에 안 들어가는 값: ${value}`);
    }
    for (let i = width - 1; i >= 0; i--) {
      this.#cur = (this.#cur << 1) | (Math.floor(value / 2 ** i) & 1);
      if (++this.#n === 8) {
        this.#bytes.push(this.#cur);
        this.#cur = 0;
        this.#n = 0;
      }
    }
  }

  // 작은 값일수록 짧게 담는다(라이스 부호). 몫은 1 을 그만큼 늘어놓고 0 으로 닫은 뒤, 나머지를 width 비트로 쓴다.
  putRice(value, width) {
    for (let i = value >> width; i > 0; i--) this.put(1, 1);
    this.put(0, 1);
    this.put(value & (2 ** width - 1), width);
  }

  putText(text, lengthBits) {
    const bytes = new TextEncoder().encode(text);
    this.put(bytes.length, lengthBits);
    for (const b of bytes) this.put(b, 8);
  }

  end() {
    if (this.#n) this.put(0, 8 - this.#n);
    return Uint8Array.from(this.#bytes);
  }
}

export class BitReader {
  #bytes;
  #pos = 0;

  constructor(bytes) {
    this.#bytes = bytes;
  }

  get left() {
    return this.#bytes.length * 8 - this.#pos;
  }

  get(width) {
    if (this.#pos + width > this.#bytes.length * 8) throw new RangeError('주소가 중간에 끊겼다');
    let value = 0;
    for (let i = 0; i < width; i++) {
      const bit = (this.#bytes[this.#pos >> 3] >> (7 - (this.#pos & 7))) & 1;
      value = value * 2 + bit;
      this.#pos++;
    }
    return value;
  }

  getRice(width) {
    let value = 0;
    while (this.get(1)) value += 1;
    return value * 2 ** width + this.get(width);
  }

  getText(lengthBits) {
    const bytes = new Uint8Array(this.get(lengthBits));
    for (let i = 0; i < bytes.length; i++) bytes[i] = this.get(8);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function toBase64Url(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const left = bytes.length - i;
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63];
    if (left > 1) out += ALPHABET[(n >> 6) & 63];
    if (left > 2) out += ALPHABET[n & 63];
  }
  return out;
}

export function fromBase64Url(text) {
  if (text.length % 4 === 1) throw new RangeError('주소가 중간에 끊겼다');
  const out = [];
  for (let i = 0; i < text.length; i += 4) {
    const part = text.slice(i, i + 4);
    let n = 0;
    for (let j = 0; j < 4; j++) {
      const v = j < part.length ? ALPHABET.indexOf(part[j]) : 0;
      if (v < 0) throw new RangeError('주소에 없는 글자가 섞였다');
      n = (n << 6) | v;
    }
    out.push((n >> 16) & 255);
    if (part.length > 2) out.push((n >> 8) & 255);
    if (part.length > 3) out.push(n & 255);
  }
  return Uint8Array.from(out);
}
