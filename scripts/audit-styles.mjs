import { readdirSync, readFileSync } from 'node:fs';
const files = [...readdirSync('.').filter(f => /^drawer-.*-style\.js$/.test(f)), 'style.css', ...readdirSync('styles').filter(f=>f.endsWith('-polish.js')).map(f=>`styles/${f}`)];
const rows = files.map(file => {
 const text=readFileSync(file,'utf8');
 return {file,backgrounds:(text.match(/\bbackground(?:-color|-image)?:/g)||[]).length,whiteRgba:(text.match(/rgba\(255,\s*255,\s*255,/g)||[]).length,backdropFilters:(text.match(/(?<!-webkit-)backdrop-filter:/g)||[]).length};
});
console.log(JSON.stringify({files:rows,totals:rows.reduce((a,r)=>({backgrounds:a.backgrounds+r.backgrounds,whiteRgba:a.whiteRgba+r.whiteRgba,backdropFilters:a.backdropFilters+r.backdropFilters}),{backgrounds:0,whiteRgba:0,backdropFilters:0})},null,2));
