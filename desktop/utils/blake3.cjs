"use strict";

// Small dependency-free BLAKE3 hasher used by Cloudflare Pages Direct Upload.
// Cloudflare's asset hashes are blake3(base64(file) + extension), hex, first 32
// characters. The implementation follows the BLAKE3 spec and was checked
// against the official test vectors (all 35 cases, 64-byte extended output).

const IV = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];

const MSG_PERMUTATION = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];

const CHUNK_START = 1;
const CHUNK_END = 2;
const PARENT = 4;
const ROOT = 8;
const BLOCK_LEN = 64;
const CHUNK_LEN = 1024;

const rotr = (word, bits) => ((word >>> bits) | (word << (32 - bits))) >>> 0;

function blockWords(block, blockLen) {
  const words = new Array(16).fill(0);
  for (let i = 0; i < blockLen; i += 1) {
    words[i >> 2] |= block[i] << ((i & 3) * 8);
  }
  return words.map((word) => word >>> 0);
}

function compress(cv, block, counterLow, counterHigh, blockLen, flags) {
  const state = [
    cv[0] >>> 0, cv[1] >>> 0, cv[2] >>> 0, cv[3] >>> 0,
    cv[4] >>> 0, cv[5] >>> 0, cv[6] >>> 0, cv[7] >>> 0,
    IV[0], IV[1], IV[2], IV[3],
    counterLow >>> 0, counterHigh >>> 0, blockLen >>> 0, flags >>> 0,
  ];

  const g = (a, b, c, d, mx, my) => {
    state[a] = (state[a] + state[b] + mx) >>> 0;
    state[d] = rotr(state[d] ^ state[a], 16);
    state[c] = (state[c] + state[d]) >>> 0;
    state[b] = rotr(state[b] ^ state[c], 12);
    state[a] = (state[a] + state[b] + my) >>> 0;
    state[d] = rotr(state[d] ^ state[a], 8);
    state[c] = (state[c] + state[d]) >>> 0;
    state[b] = rotr(state[b] ^ state[c], 7);
  };

  let m = block.slice();
  for (let round = 0; round < 7; round += 1) {
    g(0, 4, 8, 12, m[0], m[1]);
    g(1, 5, 9, 13, m[2], m[3]);
    g(2, 6, 10, 14, m[4], m[5]);
    g(3, 7, 11, 15, m[6], m[7]);
    g(0, 5, 10, 15, m[8], m[9]);
    g(1, 6, 11, 12, m[10], m[11]);
    g(2, 7, 8, 13, m[12], m[13]);
    g(3, 4, 9, 14, m[14], m[15]);
    if (round < 6) m = MSG_PERMUTATION.map((index) => m[index]);
  }

  for (let i = 0; i < 8; i += 1) {
    state[i] = (state[i] ^ state[i + 8]) >>> 0;
    state[i + 8] = (state[i + 8] ^ cv[i]) >>> 0;
  }
  return state;
}

class ChunkState {
  constructor(key, counter, flags) {
    this.cv = key.slice();
    this.counter = counter;
    this.block = Buffer.alloc(BLOCK_LEN);
    this.blockLen = 0;
    this.blocksCompressed = 0;
    this.flags = flags;
  }

  len() {
    return BLOCK_LEN * this.blocksCompressed + this.blockLen;
  }

  startFlag() {
    return this.blocksCompressed === 0 ? CHUNK_START : 0;
  }

  update(input) {
    let pos = 0;
    while (pos < input.length) {
      if (this.blockLen === BLOCK_LEN) {
        this.cv = compress(
          this.cv,
          blockWords(this.block, BLOCK_LEN),
          this.counter >>> 0,
          Math.floor(this.counter / 4294967296) >>> 0,
          BLOCK_LEN,
          this.flags | this.startFlag(),
        ).slice(0, 8);
        this.blocksCompressed += 1;
        this.block.fill(0);
        this.blockLen = 0;
      }

      const take = Math.min(BLOCK_LEN - this.blockLen, input.length - pos);
      input.copy(this.block, this.blockLen, pos, pos + take);
      this.blockLen += take;
      pos += take;
    }
  }

  output() {
    return {
      inputCv: this.cv,
      block: blockWords(this.block, this.blockLen),
      counterLow: this.counter >>> 0,
      counterHigh: Math.floor(this.counter / 4294967296) >>> 0,
      blockLen: this.blockLen,
      flags: this.flags | this.startFlag() | CHUNK_END,
    };
  }
}

function hashBlake3(input, outputLength = 32) {
  const key = IV.slice();
  let chunk = new ChunkState(key, 0, 0);
  const cvStack = [];

  const parentCv = (left, right) =>
    compress(key, [...left.slice(0, 8), ...right.slice(0, 8)], 0, 0, BLOCK_LEN, PARENT).slice(0, 8);

  const addChunkCv = (cv, totalChunks) => {
    let next = cv;
    let chunks = totalChunks;
    while (chunks % 2 === 0) {
      next = parentCv(cvStack.pop(), next);
      chunks = Math.floor(chunks / 2);
    }
    cvStack.push(next);
  };

  let pos = 0;
  while (pos < input.length) {
    if (chunk.len() === CHUNK_LEN) {
      const out = chunk.output();
      const cv = compress(
        out.inputCv,
        out.block,
        out.counterLow,
        out.counterHigh,
        out.blockLen,
        out.flags,
      ).slice(0, 8);
      addChunkCv(cv, chunk.counter + 1);
      chunk = new ChunkState(key, chunk.counter + 1, 0);
    }

    const take = Math.min(CHUNK_LEN - chunk.len(), input.length - pos);
    chunk.update(input.subarray(pos, pos + take));
    pos += take;
  }

  let out = chunk.output();
  while (cvStack.length) {
    const left = cvStack.pop();
    const rightCv = compress(
      out.inputCv, out.block, out.counterLow, out.counterHigh, out.blockLen, out.flags,
    ).slice(0, 8);
    out = {
      inputCv: key,
      block: [...left.slice(0, 8), ...rightCv.slice(0, 8)],
      counterLow: 0,
      counterHigh: 0,
      blockLen: BLOCK_LEN,
      flags: PARENT,
    };
  }

  const result = Buffer.alloc(outputLength);
  let filled = 0;
  let outputBlockCounter = 0;
  while (filled < outputLength) {
    const words = compress(
      out.inputCv,
      out.block,
      outputBlockCounter >>> 0,
      Math.floor(outputBlockCounter / 4294967296) >>> 0,
      out.blockLen,
      out.flags | ROOT,
    );
    for (let i = 0; i < 16 && filled + 4 <= outputLength; i += 1) {
      result.writeUInt32LE(words[i], filled);
      filled += 4;
    }
    outputBlockCounter += 1;
  }

  return result.toString("hex");
}

module.exports = { hashBlake3 };
