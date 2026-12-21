/** Width variants are generated ahead of time for the demo imagery. */
export function imageSrcSet(src:string):string {
 const base=src.replace(/\.webp$/, '');
 const originalWidth = /\/(restaurant|cafe|fun)\.webp$/.test(src) ? 1536 : 1100;
 return `${base}-480.webp 480w, ${base}-800.webp 800w, ${src} ${originalWidth}w`;
}
