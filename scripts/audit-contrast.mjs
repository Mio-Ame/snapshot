import { pathToFileURL } from 'node:url';
import { AMBIENT_SWATCHES, TEXTURE_PRESETS, SKIN_PRESETS, deriveAmbientPalette, buildSkinCssVars } from '../skin.js';

const seeds = [
  ...AMBIENT_SWATCHES,
  ...SKIN_PRESETS.map(p => ({label:p.label, hex:p.accentColor})),
  ...Object.entries({纯黑:'#000000',纯白:'#ffffff',荧光粉:'#ff00ff',荧光绿:'#00ff00',明黄:'#ffff00',深紫:'#330066',正红:'#ff0000',浅灰:'#d3d3d3'})
    .map(([label,hex]) => ({label,hex})),
];

function channels(css) {
  if (/^#[a-f0-9]{6}$/i.test(css)) return css.slice(1).match(/../g).map(v => parseInt(v,16));
  if (!/^rgba?\(/.test(css)) throw Error(css);
  return css.match(/[\d.]+/g).map(Number);
}
function over(css, bg) {
  const [r,g,b,a=1] = channels(css);
  return [r,g,b].map((c,i) => c*a + bg[i]*(1-a));
}
function luminance(rgb) {
  const [r,g,b] = rgb.map(v => v/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return .2126*r + .7152*g + .0722*b;
}
export function contrast(a,b) {
  const x=luminance(a), y=luminance(b);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}

export function auditContrast() {
  const rows=[];
  for (const {label,hex} of seeds) for (const isDark of [false,true]) for (const {id:texture,opacity} of TEXTURE_PRESETS) {
    const mode=isDark?'dark':'light';
    const palette=deriveAmbientPalette(hex,{isDark,texture});
    const skin=buildSkinCssVars({appearanceMode:mode,opacity,ambientColor:hex,texture,useAmbientEngine:true});
    if (skin.theme!==mode || skin.accentColor!==palette.accentHex) throw Error('palette mismatch');
    const css=key=>skin.vars['--snap-'+key];
    const panel=channels(palette.panelHex), solid=channels(palette.solidHex);
    const glass=over(css('glass'),solid);
    function check(pair,fg,bg) {
      const ratio=contrast(over(css(fg),bg),bg);
      if (!Number.isFinite(ratio)) throw Error(pair);
      rows.push({label,hex,mode,texture,pair,ratio});
    }
    const glow=over(css('glass-glow').match(/rgba\([^)]+\)/)[0],glass);
    const head=over(css('head-bg').match(/rgba\([^)]+\)/)[0],glow);
    const surfaces={panel,solid,glass,glow,head};
    for (const key of ['tile','tile-hover','inset','card-strong','row-bg','menu-bg','btn-bg','btn-bg-hover','accent-soft']) {
      surfaces[key]=over(css(key),glass);
    }
    for (const [name,bg] of Object.entries(surfaces)) {
      for (const fg of ['ink','muted','fine','micro','meta-ink','head-icon-ink','accent']) check(fg+'/'+name,fg,bg);
    }
    for (const key of ['ok','warn','danger']) {
      check(key+'/glass',key,glass);
      check(key+'/soft',key,over(css(key+'-soft'),glass));
    }
    for (const key of ['cta-bg','cta-bg-hover']) check(key,'cta-ink',over(css(key),glass));
    check('accent-ink/accent','accent-ink',channels(palette.accentHex));
  }
  return rows;
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const rows=auditContrast(), bad=rows.filter(r=>r.ratio<4.5);
  console.log({pairs:rows.length,failed:bad.length,worst:rows.reduce((a,b)=>a.ratio<b.ratio?a:b)});
  for (const {label,hex} of seeds) {
    const minima=['light','dark'].map(mode=>Math.min(...rows.filter(r=>r.label===label&&r.mode===mode).map(r=>r.ratio)));
    console.log('| '+[label,hex,...minima.map(n=>n.toFixed(4))].join(' | ')+' |');
  }
  if (bad.length) {
    console.log([...new Set(bad.map(r=>r.mode+' '+r.pair))]);
    process.exitCode=1;
  }
}
