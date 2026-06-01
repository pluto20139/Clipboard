const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32Table() {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  return table;
}

const CRC_TABLE = crc32Table();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xFF];
  }
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeB = Buffer.from(type);
  const crcInput = Buffer.concat([typeB, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput));
  return Buffer.concat([len, typeB, data, crc]);
}

function generatePNG(size, fillR, fillG, fillB) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 1;

  const rawData = Buffer.alloc(size * (size * 4 + 1));
  let offset = 0;
  for (let y = 0; y < size; y++) {
    rawData[offset++] = 0;
    for (let x = 0; x < size; x++) {
      const dist = Math.sqrt((x - cx + 0.5) ** 2 + (y - cy + 0.5) ** 2);
      const inside = dist <= r;
      rawData[offset++] = inside ? fillR : 0;
      rawData[offset++] = inside ? fillG : 0;
      rawData[offset++] = inside ? fillB : 0;
      rawData[offset++] = inside ? 255 : 0;
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 6;
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;

  const deflated = zlib.deflateSync(rawData);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdrData),
    pngChunk('IDAT', deflated),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

const outDir = path.join(__dirname, '..', 'public', 'icons');
const outPath = path.join(outDir, 'tray-icon.png');
const templatePath = path.join(outDir, 'tray-icon-template.png');

if (!fs.existsSync(outPath)) {
  const png = generatePNG(22, 66, 165, 245);
  fs.writeFileSync(outPath, png);
  console.log('Tray icon created:', outPath);
}

if (!fs.existsSync(templatePath)) {
  const png = generatePNG(22, 66, 165, 245);
  fs.writeFileSync(templatePath, png);
  console.log('Tray template icon created:', templatePath);
}
