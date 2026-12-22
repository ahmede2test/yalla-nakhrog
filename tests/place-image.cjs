const assert=require('node:assert/strict');
const sharp=require('sharp');
const {normalizePlaceImage,MAX_INPUT_BYTES,MAX_OUTPUT_BYTES}=require('../src/lib/server/place-image.cjs');
(async()=>{
 const source=await sharp({create:{width:1900,height:200,channels:4,background:{r:4,g:5,b:6,alpha:0.5}}}).png().withMetadata({exif:{IFD0:{Copyright:'private test metadata'}}}).toBuffer();
 const result=await normalizePlaceImage(source);const meta=await sharp(result).metadata();
 assert.equal(meta.format,'jpeg');assert.equal(meta.width,1600);assert(!meta.exif);assert(!meta.hasAlpha);assert(result.length<=MAX_OUTPUT_BYTES);
 const validJpeg=await sharp({create:{width:20,height:20,channels:3,background:'#fff'}}).jpeg().toBuffer();assert((await normalizePlaceImage(validJpeg)).length>0);
 for(const invalid of [Buffer.alloc(0),Buffer.alloc(MAX_INPUT_BYTES+1),Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),Buffer.from([137,80,78,71,13,10,26,10]),Buffer.concat([Buffer.from([255,216,255]),Buffer.from('not an image')])])await assert.rejects(normalizePlaceImage(invalid));
 const oversizedPixels=await sharp({create:{width:4001,height:4000,channels:3,background:'#fff'}}).png().toBuffer();await assert.rejects(normalizePlaceImage(oversizedPixels));
 console.log('Place image: JPEG/PNG decoding, metadata removal and bounds passed (local)');
})().catch(e=>{console.error(e);process.exitCode=1});
