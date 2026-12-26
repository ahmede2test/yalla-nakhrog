// Only JPEG and PNG are accepted. Content is decoded and re-encoded; filenames,
// EXIF, comments, alpha and other source metadata are never retained.
const sharp = require('sharp');
const MAX_INPUT_BYTES = 3 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 1024 * 1024;
const MAX_PIXELS = 16_000_000;
async function normalizePlaceImage(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > MAX_INPUT_BYTES) throw new Error('invalid-image');
  const png = bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg = bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!png && !jpeg) throw new Error('invalid-image');
  try {
    const opts={failOn:'warning',limitInputPixels:MAX_PIXELS,animated:false};
    const info=await sharp(bytes,opts).metadata();
    if ((png && info.format!=='png') || (jpeg && info.format!=='jpeg') || !info.width || !info.height || info.width*info.height>MAX_PIXELS || (info.pages||1)!==1) throw new Error('invalid-image');
    const output=await sharp(bytes,opts).rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:80,mozjpeg:true}).toBuffer();
    if (!output.length || output.length>MAX_OUTPUT_BYTES) throw new Error('invalid-image');
    return output;
  } catch { throw new Error('invalid-image'); }
}
module.exports={normalizePlaceImage,MAX_INPUT_BYTES,MAX_OUTPUT_BYTES};
