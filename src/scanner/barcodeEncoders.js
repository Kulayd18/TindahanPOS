import { makeEAN13 } from '../constants/sampleData.js';

// PURE OFFLINE 1D BARCODE ENCODERS (EAN-13 & CODE-39)
export const EAN_L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];

export const EAN_G = [
  '0100111',
  '0110011',
  '0011011',
  '0100001',
  '0011101',
  '0111001',
  '0000101',
  '0010001',
  '0001001',
  '0010111',
];

export const EAN_R = EAN_L.map((bits) =>
  bits
    .split('')
    .map((b) => (b === '1' ? '0' : '1'))
    .join('')
);

export const EAN_PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];

export const isValidEAN13 = (code) => {
  const s = String(code || '').trim();
  if (!/^\d{13}$/.test(s)) return false;
  return makeEAN13(s.slice(0, 12)) === s;
};

export const encodeEAN13Bits = (code) => {
  const first = Number(code[0]);
  const parity = EAN_PARITY[first];
  let bits = '101';
  for (let i = 1; i <= 6; i++) {
    const d = Number(code[i]);
    bits += parity[i - 1] === 'L' ? EAN_L[d] : EAN_G[d];
  }
  bits += '01010';
  for (let i = 7; i <= 12; i++) {
    bits += EAN_R[Number(code[i])];
  }
  bits += '101';
  return bits;
};

const CODE39_MAP = {
  '0': '000110100',
  '1': '100100001',
  '2': '001100001',
  '3': '101100000',
  '4': '000110001',
  '5': '100110000',
  '6': '001110000',
  '7': '000100101',
  '8': '100100100',
  '9': '001100100',
  A: '100001001',
  B: '001001001',
  C: '101001000',
  D: '000011001',
  E: '100011000',
  F: '001011000',
  G: '000001101',
  H: '100001100',
  I: '001001100',
  J: '000011100',
  K: '100000011',
  L: '001000011',
  M: '101000010',
  N: '000010011',
  O: '100010010',
  P: '001010010',
  Q: '000000111',
  R: '100000110',
  S: '001000110',
  T: '000010110',
  U: '110000001',
  V: '011000001',
  W: '111000000',
  X: '010010001',
  Y: '110010000',
  Z: '011010000',
  '-': '010000101',
  '.': '110000100',
  ' ': '011000100',
  '*': '010010100',
};

export const encodeCode39Bits = (text) => {
  const sanitized = String(text || '000000')
    .toUpperCase()
    .replace(/[^0-9A-Z\-. ]/g, '-');
  const full = `*${sanitized}*`;
  let bits = '';
  for (let i = 0; i < full.length; i++) {
    const pattern = CODE39_MAP[full[i]] || CODE39_MAP['-'];
    for (let j = 0; j < pattern.length; j++) {
      const width = pattern[j] === '1' ? 2 : 1;
      const color = j % 2 === 0 ? '1' : '0';
      bits += color.repeat(width);
    }
    if (i < full.length - 1) bits += '0';
  }
  return bits;
};
