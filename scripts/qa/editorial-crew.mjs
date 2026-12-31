// Complete printed edition: content preservation, native scrolling, and the crew: on a laptop by name and by face, the two linked, as the chapter first set it; on a small screen everybody's name and office under their own photograph.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import ts from 'typescript';

const [, , base = 'http://localhost:3350', out = '/tmp/acm-editorial-crew-qa'] = process.argv;
mkdirSync(out, { recursive: true });
const mapping = JSON.parse(readFileSync('src/content/generated/crew-portraits.json', 'utf8')).members;
// (What each photograph is sent as: scripts/photos.mjs. The rest of that is scripts/qa/photos.mjs.)
const cuts = JSON.parse(readFileSync('src/content/generated/photos.json', 'utf8'));
const itself = p => assert.ok(new URL(p.file).pathname.startsWith(`/photos/${cuts[p.src].id}-`), `${p.src}: the file shown is cut from this photograph`);
assert.equal(Object.keys(mapping).length, 15);
assert.equal(readdirSync('acm photos').filter(f => /\.png$/i.test(f)).length, 15);
const hash = p => createHash('sha256').update(readFileSync(p)).digest('hex');
for (const [name, photo] of Object.entries(mapping)) {
  assert.equal(hash(`acm photos/${photo.source.file}`), photo.source.sha256, `${name}: verified identity`);
  assert.equal(hash(`public/media/crew/originals/${photo.source.file}`), photo.source.sha256, `${name}: unchanged original`);
  const response = await fetch(`${base}/media/crew/originals/${encodeURIComponent(photo.source.file)}${photo.revision ? `?v=${photo.revision}` : ''}`);
  assert.equal(response.status, 200, `${name}: original served`);
  assert.equal(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex'), photo.source.sha256, `${name}: served bytes match root photograph`);
}
// Who is in which domain, and with what office: the chapter's record itself, not what the page makes of it.
const { outputText: record } = ts.transpileModule(readFileSync('src/content/teams.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { TEAM_DOMAINS, domainTitle } = await import(`data:text/javascript;base64,${Buffer.from(record).toString('base64')}`);
const CREW = TEAM_DOMAINS.map(d => ({slug:d.slug, name:domainTitle(d.name), members:d.members.map(name => { const role=d.officers?.find(o=>o.name===name)?.role; return [name, role ? domainTitle(role) : null]; })}));
assert.deepEqual(CREW.flatMap(d=>d.members.map(([name])=>name)).sort(), Object.keys(mapping).sort());
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [], passed = [], observations = [];
const wait = ms => new Promise(r => setTimeout(r, ms));
// The complete edition is the journey's text version, and what stands in for the journey in a browser that can't draw it: here
// it is a page of its own, as it was at /archive before that became a website (whose own test is pages.mjs).
const edition = async (p, at) => {
  await p.goto(`${at}/journey`, {waitUntil:'networkidle0'});
  if (await p.$('.publication')) await p.waitForFunction(()=>document.documentElement.dataset.fallback==='true');
};
/** On a small screen: one list, everybody under their own domain's name, with their name and office at their own face. */
async function list(page,w,h,touch) {
  const data = await page.$eval('.crew', e => ({
    columns:new Set([...e.querySelectorAll('li')].map(li=>Math.round(li.getBoundingClientRect().left))).size,
    count:e.querySelector('.crew-head p').textContent,
    // What is under what, as it is seen: each domain's name, and the list of faces that starts nearest below it.
    domains:[...e.querySelectorAll('h3')].map(h=>{
      const seen=x=>{const r=x.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(x).visibility==='visible'&&Number(getComputedStyle(x).opacity)>.9;};
      const name=h.getBoundingClientRect();
      const lists=[...e.querySelectorAll('ul')].map(ul=>({ul,r:ul.getBoundingClientRect()})).filter(({r})=>r.height&&Math.abs(r.left-name.left)<2&&r.top>=name.bottom-1);
      const under=lists.sort((a,b)=>a.r.top-b.r.top)[0];
      return {
        slug:h.id, name:h.textContent, plain:getComputedStyle(h).textTransform==='none', gap:under&&under.r.top-name.bottom,
        shown:under?[...under.ul.querySelectorAll('li')].map(li=>{
          const img=li.querySelector('img'), photo=img.getBoundingClientRect(), [label,office]=li.querySelectorAll('p');
          const beside=li.matches(':only-child')&&innerWidth<600, at=label.getBoundingClientRect();
          return {name:seen(label)?label.textContent:null, office:office?(seen(office)?office.textContent:'(hidden)'):null, clear:beside?at.left>=photo.right:at.top>=photo.bottom&&at.top-photo.bottom<30&&Math.abs(at.left-photo.left)<20, size:parseFloat(getComputedStyle(label).fontSize), alt:img.alt, src:img.dataset.photo, file:img.currentSrc, whole:photo.width>60&&photo.height>photo.width};
        }):[],
      };
    }),
    text:e.textContent, links:e.querySelectorAll('a').length, pressed:e.querySelectorAll('button,[tabindex],[aria-pressed]').length,
  }));
  // One list on every screen: nobody's name is anywhere but with their own face, under their own domain's.
  assert.deepEqual(data.domains.map(d=>[d.slug,d.name]),CREW.map(d=>[d.slug,d.name]),`${w}: the domains, in the chapter's order; a link to each still arrives`);
  assert.equal(data.count,'15 people');
  for(const [i,domain] of data.domains.entries()) {
    assert.deepEqual(domain.shown.map(p=>[p.name,p.office]),CREW[i].members,`${w}: ${domain.name}: its own people under it, each with their name and office`);
    assert.ok(domain.gap>=0&&domain.gap<40&&domain.plain,`${w}: ${domain.name} is with its people (${domain.gap}), as it is written`);
    assert.ok(domain.shown.every(p=>p.clear&&p.whole&&p.size>=14),`${w}: ${domain.name}: names to be read, each at its photograph and clear of it`);
    for(const p of domain.shown) {
      assert.equal(p.alt,p.name,`${w}: ${p.name}: their photograph says so too`);
      assert.equal(p.src,`/media/crew/originals/${mapping[p.name].source.file}`,`${w}: ${p.name}: their own photograph`);
      itself(p);
    }
  }
  assert.equal(new Set(data.domains.flatMap(d=>d.shown.map(p=>p.src))).size,15);
  assert.equal(data.columns,w<600?2:4,'Four columns, two on a phone held upright');
  assert.equal(data.links,0); assert.equal(data.pressed,0,'Faces are to be looked at: nothing there asks to be pressed, or takes the keyboard’s place');
  assert.equal(/2023\d{6}/.test(data.text),false);
  // Read out, they go together too: a region for each domain, named for it, and in it an item for each of its people — their photograph, their name, their office.
  const told=[], read=(node,domain,item)=>{
    if(node.role==='region'&&node.name!=='The Crew') told.push(domain={name:node.name,people:[]});
    if(node.role==='listitem') domain.people.push(item=[]);
    if(item&&['image','StaticText'].includes(node.role)) item.push(node.name);
    for(const child of node.children??[]) read(child,domain,item);
  };
  read(await page.accessibility.snapshot({interestingOnly:false,root:await page.$('.crew')}));
  assert.deepEqual(told,CREW.map(d=>({name:d.name,people:d.members.map(([name,office])=>[name,name,...(office?[office]:[])])})),`${w}: what a screen reader is told of the crew`);
  if(w===1440) {
    for(const name of ['Renuka Devi A C','Suhasri S','Swayamprabha Narayanan','Janis Miracline A']) {
      const portrait=await page.$(`.crew img[alt="${name}"]`);
      await portrait.scrollIntoView();
      await page.screenshot({path:`${out}/edited-${mapping[name].source.file.replace(/\.\w+$/,'')}.png`});
    }
  }
  // Pointing at somebody, or touching them, moves nothing and dims nobody.
  const boxes=()=>page.$$eval('.crew li',l=>l.map(li=>{const r=li.getBoundingClientRect();return [r.left,r.top+scrollY,r.width,r.height,getComputedStyle(li).opacity].join();}));
  const photo=await page.$('.crew img[alt="Prithvi"]'); await photo.scrollIntoView();
  const before=await boxes(); if(touch) await photo.tap(); else await photo.hover();
  await wait(250); assert.deepEqual(await boxes(),before);
  await page.$eval('.crew-head',e=>e.scrollIntoView()); await page.screenshot({path:`${out}/${w}x${h}-crew.png`});
  assert.equal(await page.$eval('.crew-people',e=>e.getClientRects().length),0,`${w}: only the one`);
  return `${data.columns} photo columns; everybody's name and office at their own face, in their own domain`;
}
/** On a laptop: the index and the wall, one crew by name and by face. Whoever is pointed at is lit in both, and the others go back. */
async function wall(page,w,h) {
  const data = await page.$eval('.crew-people', e => ({
    names:[...e.querySelectorAll('.crew-index button')].map(b=>b.firstElementChild.textContent),
    roles:[...e.querySelectorAll('.crew-index button')].filter(b=>b.children[1]).map(b=>[b.firstElementChild.textContent,b.children[1].textContent]),
    photos:[...e.querySelectorAll('.crew-photo-wall img')].map(i=>({alt:i.alt,src:i.dataset.photo,file:i.currentSrc,whole:i.getBoundingClientRect().width>120&&i.getBoundingClientRect().height>i.getBoundingClientRect().width})),
    titles:[...e.querySelectorAll('.crew-index h3')].map(h=>h.textContent),
    domains:[...e.querySelectorAll('.crew-index section')].map(e=>e.dataset.domain),
    columns:getComputedStyle(e.querySelector('.crew-photo-wall')).gridTemplateColumns.split(' ').length,
    beside:e.querySelector('.crew-photo-wall').getBoundingClientRect().left>=e.querySelector('.crew-index').getBoundingClientRect().right&&Math.abs(e.querySelector('.crew-photo-wall').getBoundingClientRect().top-e.querySelector('.crew-index').getBoundingClientRect().top)<2,
    head:e.querySelector('.crew-people-heading').innerText.replace(/\s+/g,' ').trim(), sizes:['.crew-people-heading h2','.crew-count'].map(n=>parseFloat(getComputedStyle(e.querySelector(n)).fontSize)),
    text:e.textContent, links:e.querySelectorAll('a').length,
  }));
  const active=()=>page.$$eval('.crew-people [data-active="true"]',l=>l.map(e=>e.dataset.person));
  assert.equal(await page.$eval('.crew',e=>e.getClientRects().length),0,`${w}: only the one`);
  assert.equal(data.photos.length,15); assert.deepEqual(data.names,CREW.flatMap(d=>d.members.map(([name])=>name)),`${w}: everybody, under their own domain`);
  assert.deepEqual(data.photos.map(p=>p.alt),data.names); assert.equal(new Set(data.photos.map(p=>p.src)).size,15);
  assert.deepEqual(data.roles,[['Visvam Srinivasan','CHAIRPERSON'],['Sankara Krishnan P','VICE CHAIRPERSON'],['Purushothaman V','SECRETARY'],['Manesh Ram','TREASURER']]);
  assert.deepEqual(data.titles,CREW.map((d,i)=>`${String(i+1).padStart(2,'0')}${d.name.toUpperCase()}`)); assert.deepEqual(data.domains,CREW.map(d=>d.slug));
  assert.equal(data.head,'The people behind the chapter The Crew 15'); assert.ok(data.sizes.every(s=>s>=58&&s===data.sizes[0]),`${w}: set large: ${data.sizes}`);
  assert.ok(data.columns===4&&data.beside,`${w}: four columns of faces, beside the names`);
  assert.equal(data.links,0); assert.equal(/2023\d{6}/.test(data.text),false);
  for(const photo of data.photos) { assert.equal(photo.src,`/media/crew/originals/${mapping[photo.alt].source.file}`); assert.ok(photo.whole,photo.alt); itself(photo); }
  // By name: both lit, the rest gone back. By face the same, and nothing moves.
  const name=await page.$('.crew-index [data-person="prithvi"]'); await name.scrollIntoView(); await name.hover();
  await wait(300); assert.deepEqual(await active(),['prithvi','prithvi']);
  const light=id=>page.$$eval(`.crew-people [data-person="${id}"]`,l=>l.map(e=>Number(getComputedStyle(e).opacity)));
  assert.deepEqual(await light('prithvi'),[1,1]); assert.ok((await light('manesh-ram')).every(o=>o>=.3&&o<=.5));
  const photo=await page.$('.crew-photo-wall [data-person="varshhaa"]'); await photo.scrollIntoView();
  const before=await photo.boundingBox(); await photo.hover(); await wait(300);
  assert.deepEqual(await active(),['varshhaa','varshhaa']); assert.deepEqual(await photo.boundingBox(),before);
  assert.equal(await page.$eval('.crew-photo-wall [data-person="varshhaa"] .crew-photo-name',e=>getComputedStyle(e).opacity),'1','and their name on it');
  await page.mouse.move(4,4); await wait(300); assert.deepEqual(await active(),[],'nobody is pointed at');
  // By keyboard, and let go of.
  const next=await page.$('.crew-photo-wall [data-person="suhasri-s"]'); await next.scrollIntoView(); await next.focus();
  assert.deepEqual(await active(),['suhasri-s','suhasri-s']); await page.keyboard.press('Escape'); assert.deepEqual(await active(),[]);
  await page.$eval('.crew-people-heading',e=>e.scrollIntoView()); await page.screenshot({path:`${out}/${w}x${h}-crew.png`});
  return 'the crew by name and by face, four columns, each lit with the other';
}
try {
  const page = await browser.newPage();
  const cannotDraw = await page.evaluateOnNewDocument(()=>{ HTMLCanvasElement.prototype.getContext=()=>null; });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', message => { if (message.type()==='error') errors.push(message.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  // Optional comparison against a previous build: content and type metrics survive refinements.
  let previous;
  const chapterSnapshot = () => {
    const root=document.querySelector('.chapter-publication');
    const typeSelectors=['.chapter-title','#about-h','.publication-lead','.chapter-event h3','.faculty-row h3','.crew-head h2','.crew h3','.crew li p','.chapter-questions summary'];
    return {
      sections:Object.fromEntries([...root.querySelectorAll('.chapter-body > .chapter-section')].map(section=>[section.id,section.textContent.replace(/\s+/g,' ').trim()])),
      typography:typeSelectors.map(selector=>{
        const style=getComputedStyle(root.querySelector(selector));
        return {selector,font:style.fontFamily,weight:style.fontWeight,size:style.fontSize,line:style.lineHeight,tracking:style.letterSpacing,margin:style.margin,padding:style.padding};
      }),
    };
  };
  if (process.env.BASELINE) {
    await page.goto(`${process.env.BASELINE}/archive`, {waitUntil:'networkidle0'});
    if(await page.$('.archive')) previous = await page.$eval('.archive', e => ({
      copy: [...e.querySelectorAll('.archive-section p, dd, .programme span, details summary, .faculty strong')].map(e => e.textContent.trim()).filter(Boolean),
      links: [...e.querySelectorAll('a')].map(a => a.getAttribute('href')),
    }));
  }
  for (const [w,h] of [[1920,1080],[1440,900],[1024,768],[768,1024],[390,844],[320,568],[844,390],[956,440]]) {
    const touch = w < 900 || h < 500;
    // Two layouts: the wide page's, and the one for a phone either way up and a tablet held upright.
    const small = w <= 1000;
    await page.setViewport({width:w,height:h,hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
    let beforeEdition;
    if(process.env.BASELINE) {
      await page.goto(`${process.env.BASELINE}/archive`, {waitUntil:'networkidle0'});
      await page.evaluate(()=>document.fonts.ready);
      if(await page.$('.chapter-publication')) beforeEdition=await page.evaluate(chapterSnapshot);
    }
    await edition(page, base);
    await page.evaluate(() => document.fonts.ready);
    // Inspect every section, not only the photographs at the end.
    for (const id of ['about','programmes','gallery','team','alumni','newsletter','faq','contact']) {
      await page.$eval('#'+id, e => e.scrollIntoView());
      await wait(100);
      const layout = await page.$eval('#'+id, e => ({
        id:e.id, background:getComputedStyle(e.closest('.publication')).backgroundColor,
        overflow:[...e.querySelectorAll('h2,h3,h4,p,a,dd')].filter(x => x.scrollWidth > x.clientWidth+2 && x.clientWidth > 0).map(x => x.textContent),
      }));
      assert.deepEqual(layout.overflow, [], `${w}: ${id} text fits`);
      if ([1440,390,844].includes(w)) await page.screenshot({path:`${out}/${w}x${h}-${id}.png`});
    }
    for (const img of await page.$$('.chapter-publication img')) {
      // (The crew is set twice: the other setting is another screen's.)
      if (!(await img.evaluate(i => i.getClientRects().length))) continue;
      await img.scrollIntoView();
      try {
        await page.waitForFunction(i => i.complete && i.naturalWidth > 0, {timeout:30000}, img);
      } catch (error) {
        console.error('Image did not become visible/loaded', await img.evaluate(i => ({alt:i.alt,src:i.currentSrc,rect:i.getBoundingClientRect().toJSON(),viewport:[innerWidth,innerHeight],scroll:scrollY,loaded:i.complete,width:i.naturalWidth})));
        throw error;
      }
    }
    const document = await page.$eval('.chapter-publication', e => ({
      text:e.textContent.replace(/\s+/g,' ').trim(), links:[...e.querySelectorAll('a')].map(a=>a.getAttribute('href')),
      gallery:[...e.querySelectorAll('.chapter-gallery img')].map(i=>({src:i.dataset.photo,file:i.currentSrc})),
      programmes:e.querySelectorAll('.chapter-event').length,
      faculty:[...e.querySelectorAll('.chapter-faculty h3')].map(e=>e.textContent),
      faq:e.querySelectorAll('details').length, old:e.querySelectorAll('.archive-section,.archive-mast,.crew-publication').length,
      overflow:window.document.documentElement.scrollWidth > innerWidth,
      order:[...e.querySelectorAll('.chapter-body > .chapter-section')].map(s=>s.id),
      navigation:[...e.querySelectorAll('.editorial-index a')].map(a=>[a.hash.slice(1),a.textContent]),
      titles:new Set([...e.querySelectorAll('.chapter-title,.publication-title,.crew-head h2')].filter(h=>h.getClientRects().length).map(h=>Math.round(h.getBoundingClientRect().left))).size,
      backgrounds:[...window.document.querySelectorAll('.chapter-edition,.chapter-edition > .archive-back,.chapter-publication,.chapter-mast,.chapter-section')].map(x=>getComputedStyle(x).backgroundColor),
      titleColor:getComputedStyle(e.querySelector('.chapter-title')).color,
      bodyColor:getComputedStyle(e).color,
    }));
    assert.equal(document.old,0,'No old structure pasted into the new publication');
    assert.equal(document.programmes,9); assert.equal(document.faq,11);
    assert.deepEqual(document.gallery.map(p=>p.src), [1,2,3,4,5,6,7,8,10,11,12,13,14,15,16].map(n=>`/media/explore/gallery/${n}.jpg`));
    document.gallery.forEach(itself);
    assert.deepEqual(document.faculty,['Dr. Ranjani Parthasarathi','Dr. Bama Srinivasan','Dr. R Arockia Xavier Annie']);
    assert.equal(document.overflow,false);
    const order=['about','programmes','gallery','team','alumni','newsletter','faq','contact'];
    assert.deepEqual(document.order,order,'Faculty and Crew precede Alumni / office bearers');
    assert.deepEqual(document.navigation,[['about','Chapter'],['programmes','Programmes'],['gallery','Gallery'],['team','Crew'],['alumni','Alumni'],['newsletter','Newsletter'],['faq','FAQ'],['contact','Contact']],'The index is the document’s order, in words');
    assert.equal(document.titles,1,'Every part’s title begins where the document’s does');
    assert.ok(document.backgrounds.every(color=>['rgb(8, 8, 8)','rgba(0, 0, 0, 0)'].includes(color)),'One near-black publication background');
    // (On a laptop the masthead is in the ink it was first set in, as the crew is.)
    assert.equal(document.titleColor,w>1000?await page.$eval('.crew-people',e=>getComputedStyle(e).color):document.bodyColor,'Masthead and editorial share warm typography color');
    if(w>1000) assert.equal(document.titleColor,'rgb(210, 208, 201)');
    if(beforeEdition) assert.deepEqual(await page.evaluate(chapterSnapshot),beforeEdition,'Existing section copy, typography and spacing unchanged');
    if (previous) {
      for (const copy of previous.copy) assert.ok(document.text.includes(copy.replace(/\s+/g,' ')), `Existing content retained: ${copy}`);
      for (const href of previous.links) assert.ok(document.links.includes(href), `Existing destination retained: ${href}`);
    }
    const crew = w>1000 ? await wall(page,w,h,touch) : await list(page,w,h,touch);
    await page.$eval('.chapter-mast',e=>e.scrollIntoView()); await page.screenshot({path:`${out}/${w}x${h}-hero.png`});
    // (Its contents move within it, and leave the journey's address alone: ArchiveLayerControls.)
    const reached = id => page.waitForFunction(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.top<innerHeight && r.bottom>0;},{timeout:15000},id);
    for(const id of order) {
      await page.$eval('.chapter-mast',e=>e.scrollIntoView({block:'start',behavior:'instant'}));
      await page.click(`.editorial-index a[href="#${id}"]`);
      await reached(id);
      assert.equal(await page.evaluate(()=>location.hash),'',`Section anchor: ${id}`);
    }
    await page.$eval('.chapter-mast',e=>e.scrollIntoView({block:'start',behavior:'instant'}));
    await page.click('.editorial-index a[href="#faq"]'); await reached('faq'); await wait(600);
    await page.click('details summary'); assert.equal(await page.$eval('details',e=>e.open),true);
    passed.push(`${w}x${h}: all sections fit; 15 gallery + 15 verified portraits; ${crew}; stable layout; anchors and FAQ`);
    observations.push({w,h,crew,document});
  }
  await page.setViewport({width:1440,height:900,isMobile:false,hasTouch:false});
  await edition(page, base);
  await page.$eval('#programmes',e=>e.scrollIntoView());
  const y0=await page.evaluate(()=>scrollY);
  await page.mouse.wheel({deltaY:240}); await wait(350);
  const y1=await page.evaluate(()=>scrollY); await wait(600);
  assert.equal(await page.evaluate(()=>scrollY),y1,'No autoplay after stopping');
  await page.mouse.wheel({deltaY:-240}); await wait(350);
  assert.equal(await page.evaluate(()=>scrollY),y0,'Native scroll is reversible');
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await edition(page, base);
  assert.ok(await page.$eval('.chapter-questions summary',e=>parseFloat(getComputedStyle(e,'::after').transitionDuration)<.001),'Reduced motion disables perceptible transitions');
  await page.removeScriptToEvaluateOnNewDocument(cannotDraw.identifier);
  // Text Version uses its original native scroller; it must not move the 3D journey.
  await page.goto(`${base}/journey?debug#archive`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__acm && document.documentElement.dataset.archive==='open',{timeout:180000});
  const progress=await page.evaluate(()=>window.__acm.progress.target);
  for(const id of ['about','programmes','gallery','team','alumni','newsletter','faq','contact']) {
    // The index is not sticky: return to it before clicking, so an offscreen
    // anchor cannot be covered by the fixed return control during automation.
    await page.$eval('.chapter-mast',e=>e.scrollIntoView({block:'start',behavior:'instant'}));
    await page.click(`.editorial-index a[href="#${id}"]`);
    await page.waitForFunction(id=>{
      const r=document.getElementById(id).getBoundingClientRect();
      return r.top<innerHeight && r.bottom>0;
    },{timeout:30000},id);
    assert.equal(await page.evaluate(()=>window.__acm.progress.target),progress);
    assert.equal(await page.evaluate(()=>location.hash),'#archive',`Overlay anchor: ${id}`);
  }
  assert.ok(await page.$eval('.archive-layer',e=>e.scrollTop)>0);
  assert.equal(await page.evaluate(()=>window.__acm.progress.target),progress);
  assert.equal(await page.evaluate(()=>location.hash),'#archive');
  await page.click('.archive-close'); await wait(500);
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.archive),'closed');
  assert.equal(await page.evaluate(()=>window.__acm.progress.target),progress);
  passed.push('Native scroll stop/reverse, reduced motion, Text Version anchor isolation and return to unchanged journey');
  assert.deepEqual(errors,[],'No browser errors or broken local assets');
} finally {
  await browser.close(); writeFileSync(`${out}/results.json`,JSON.stringify({passed,errors,observations},null,2));
}
console.log(passed.join('\n'));
process.exit(0);
