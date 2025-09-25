const $ = (s, r=document)=>r.querySelector(s);
const $$ = (s, r=document)=>Array.from(r.querySelectorAll(s));
const fmt = (n)=> `$${(Math.round((+n||0)*100)/100).toFixed(2)}`;

const UNITS = ['ea','yard','ton','hr','visit','app','lf','load'];
const PRICE_CHOICES = [25,35,45,55,65,75,90,120,160,250,500];

const state = { lines: [], selectedId:null, terms:'', sowGlobal:'' };

async function loadData(){ const res = await fetch('data/addons.json',{cache:'no-store'}); return res.json(); }

function optionList(items, selected){ return items.map(v=>`<option ${v===selected?'selected':''}>${v}</option>`).join(''); }

function drawRow(line, idx, scopePresets){
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `
    <div>${idx+1}</div>
    <div><select class="desc"></select></div>
    <div><select class="unit">${UNITS.map(u=>`<option ${u===line.unit?'selected':''}>${u}</option>`).join('')}</select></div>
    <div><select class="qty">${[1,2,3,4,5,6,8,10].map(q=>`<option value="${q}" ${q==line.qty?'selected':''}>${q}</option>`).join('')}</select></div>
    <div><select class="price">${PRICE_CHOICES.map(p=>`<option value="${p}" ${p==line.priceEach?'selected':''}>${fmt(p)}</option>`).join('')}<option value="custom">Custom…</option></select></div>
    <div><select class="sow">${scopePresets.map(s=>`<option ${s===line.sow?'selected':''}>${s}</option>`).join('')}<option>Custom…</option></select></div>
    <div class="small">${(line.photos||[]).length} photo(s)</div>
    <div class="right subtotal">${fmt(line.qty*line.priceEach)}</div>
    <div><button class="remove">🗑</button></div>
  `;
  row.onclick = ()=>{ state.selectedId = line.id; };
  row.querySelector('.unit').onchange = e=> line.unit = e.target.value;
  row.querySelector('.qty').onchange  = e=>{ line.qty = +e.target.value; updateTotals(); };
  row.querySelector('.price').onchange= e=>{
    const v = e.target.value;
    if (v==='custom'){ const c = prompt('Custom price each (number)?', line.priceEach||0); if(c!==null) line.priceEach = +c||0; }
    else { line.priceEach = +v; }
    updateTotals();
  };
  row.querySelector('.sow').onchange= e=>{
    const v = e.target.value;
    if (v==='Custom…'){ const c = prompt('Custom scope for this line:', line.sow||''); if(c!==null) line.sow = c; }
    else { line.sow = v; }
  };
  row.querySelector('.remove').onclick = (e)=>{ e.stopPropagation(); state.lines = state.lines.filter(l=>l.id!==line.id); renderLines(scopePresets); };
  fillDescSelect(row.querySelector('.desc'), line);
  return row;
}

async function fillDescSelect(sel, line){
  const data = await loadData();
  sel.innerHTML = '';
  let options = ['<option value="">Select…</option>'];
  data.categories.forEach(cat=>{
    options.push(`<optgroup label="${cat.name}">`);
    cat.items.forEach(it=> options.push(`<option value="${it.id}" ${line.catalogId===it.id?'selected':''}>${it.label}</option>`));
    options.push('</optgroup>');
  });
  options.push('<option value="OTHER">Other (type)…</option>');
  sel.innerHTML = options.join('');
  sel.onchange = (e)=>{
    const id = e.target.value;
    if (id==='OTHER'){ const custom = prompt('Describe the line item:', line.description||''); if (custom!==null){ line.description = custom; line.catalogId=null; } sel.value='OTHER'; return; }
    const it = data.categories.flatMap(c=>c.items).find(i=>i.id===id);
    if (it){ line.catalogId=it.id; line.description=it.label; line.unit=it.unit; line.priceEach=+it.price; renderLines((window._scopePresets||[])); }
  };
  if (!line.catalogId && line.description) sel.value='OTHER';
}

function addLineFromCatalog(id, qty=1){
  const idv = crypto.randomUUID();
  state.lines.push({ id:idv, catalogId:id, description:'', unit:'ea', qty:+qty, priceEach:0, photos:[], sow:'' });
  state.selectedId = idv;
  renderLines((window._scopePresets||[]));
}

function renderLines(scopePresets){
  const rows = $('#rows'); rows.innerHTML='';
  state.lines.forEach((l,i)=> rows.appendChild(drawRow(l,i,scopePresets)) );
  updateTotals();
}

function updateTotals(){
  let total=0;
  $$('.row', $('#rows')).forEach((row,i)=>{
    const line = state.lines[i];
    const sub=(+line.qty||0)*(+line.priceEach||0);
    total += sub;
    $('.subtotal', row).textContent = fmt(sub);
  });
  $('#total').textContent = fmt(total);
}

async function initUI(){
  const data = await loadData();
  window._scopePresets = data.scopePresets || [];
  const termsPresets = data.termsPresets || [];
  // Catalog dropdown
  const sel = $('#catalog'); sel.innerHTML = '<option value="">Catalog…</option>';
  data.categories.forEach(cat=>{
    const og = document.createElement('optgroup'); og.label = cat.name;
    cat.items.forEach(it=>{ const op = document.createElement('option'); op.value=it.id; op.textContent = `${it.label} — ${it.unit} @ $${it.price}`; og.appendChild(op); });
    sel.appendChild(og);
  });
  $('#add-from-catalog').onclick = ()=>{ const id = sel.value; if(!id) return; addLineFromCatalog(id, +$('#qty-preset').value||1); };
  $('#add-bundle').onclick = ()=>{
    const b = $('#bundle').value;
    if (b==='beds') ['bed-pre','edge-cut','mulch'].forEach(id=>addLineFromCatalog(id,1));
    if (b==='lawn') ['fert-app','lawn-leveling'].forEach(id=>addLineFromCatalog(id,1));
    if (b==='cleanup') ['leaf-clean','storm-debris'].forEach(id=>addLineFromCatalog(id,1));
  };
  // Terms + Global SOW dropdowns
  const tsel = $('#terms'); tsel.innerHTML = termsPresets.map(t=>`<option>${t}</option>`).join('');
  tsel.onchange = e=> state.terms = e.target.value; state.terms = tsel.value;
  const gsel = $('#sow-global'); gsel.innerHTML = (data.scopePresets||[]).map(s=>`<option>${s}</option>`).join('') + '<option>Custom…</option>';
  gsel.onchange = e=>{ const v=e.target.value; if(v==='Custom…'){ const c=prompt('Custom global scope of work:', state.sowGlobal||''); if(c!==null) state.sowGlobal=c; } else { state.sowGlobal=v; } };
  // Photo handling
  $('#photo-input').addEventListener('change', async (e)=>{
    const files=[...e.target.files||[]]; if(!files.length) return;
    let line = state.lines.find(l=>l.id===state.selectedId) || state.lines[state.lines.length-1];
    if(!line){ addLineFromCatalog('',1); line = state.lines[state.lines.length-1]; }
    for(const f of files){
      const dataUrl = await new Promise((res,rej)=>{ const fr=new FileReader(); fr.onload=e=>res(e.target.result); fr.onerror=rej; fr.readAsDataURL(f); });
      line.photos.push({ dataUrl, caption:f.name });
    }
    renderLines(window._scopePresets||[]);
    e.target.value='';
  });
  renderLines(window._scopePresets||[]);
}

$('#go').onclick = async ()=>{
  const v = $('#actions').value;
  if (v==='client'){ openClient(); return; }
  if (v==='quote-sheet'){ openQuoteSheet(); return; }
  if (v==='proposal-form'){ openProposalForm(); return; }
  if (v==='save'){ localStorage.setItem('sr-sow', JSON.stringify(state)); alert('Saved'); return; }
  if (v==='load'){ const raw=localStorage.getItem('sr-sow'); if(!raw) return alert('No save found'); Object.assign(state, JSON.parse(raw)); renderLines(window._scopePresets||[]); alert('Loaded'); return; }
  if (v==='png'){ exportCurrent('png'); return; }
  if (v==='pdf'){ exportCurrent('pdf'); return; }
  if (v==='clear'){ if(confirm('Clear all lines?')){ state.lines=[]; renderLines(window._scopePresets||[]); } return; }
};

function hideAll(){ ['client-proposal','quote-sheet','proposal-form'].forEach(id=>$('#'+id).classList.add('hidden')); }
function openClient(){
  hideAll(); const host = $('#client-proposal'); host.classList.remove('hidden'); host.innerHTML='';
  host.innerHTML = `
    <h2 class="titleline">Client Proposal</h2>
    <div class="small">${state.sowGlobal ? ('Scope: '+state.sowGlobal) : ''}</div>
    <div class="grid-two" id="grid"></div>
  `;
  const grid = $('#grid', host); let total=0;
  state.lines.forEach(l=>{
    const sub=(+l.qty||0)*(+l.priceEach||0); total+=sub;
    const card=document.createElement('div'); card.className='card';
    card.innerHTML = `
      <div><strong>${l.description||'Line item'}</strong></div>
      <div class="small">${l.qty||1} × ${l.unit||'ea'} @ ${fmt(l.priceEach||0)}</div>
      ${l.sow?`<div class="small"><em>Scope:</em> ${l.sow}</div>`:''}
      <div>${(l.photos||[]).map(p=>`<img src="${p.dataUrl}">`).join('')}</div>
      <div class="right"><strong>Line Subtotal:</strong> ${fmt(sub)}</div>
    `;
    grid.appendChild(card);
  });
  const tot=document.createElement('div'); tot.className='right'; tot.style.fontWeight='700'; tot.textContent=`Total (before tax): ${fmt(total)}`;
  host.appendChild(tot);
  if (state.terms){ const t=document.createElement('div'); t.className='small'; t.style.marginTop='8px'; t.innerHTML = `<strong>Terms:</strong> ${state.terms}`; host.appendChild(t); }
  window.scrollTo({top:host.offsetTop-60, behavior:'smooth'});
}

function openQuoteSheet(){
  hideAll(); const host=$('#quote-sheet'); host.classList.remove('hidden'); host.innerHTML='';
  let total=0;
  host.innerHTML = `
    <h2 class="titleline">Quick Quote Sheet</h2>
    ${state.sowGlobal?`<div class="small"><strong>Scope:</strong> ${state.sowGlobal}</div>`:''}
    <table style="width:100%; border-collapse:collapse; margin-top:8px">
      <thead><tr><th style="text-align:left;border-bottom:1px solid #ddd">Description</th><th style="text-align:right;border-bottom:1px solid #ddd">Qty</th><th style="text-align:right;border-bottom:1px solid #ddd">Unit</th><th style="text-align:right;border-bottom:1px solid #ddd">Price Each</th><th style="text-align:right;border-bottom:1px solid #ddd">Line $</th></tr></thead>
      <tbody id="qbody"></tbody>
    </table>
  `;
  const body = $('#qbody', host);
  state.lines.forEach(l=>{
    const sub=(+l.qty||0)*(+l.priceEach||0); total+=sub;
    const tr=document.createElement('tr');
    tr.innerHTML = `<td>${l.description}${l.sow?`<div class="small">${l.sow}</div>`:''}</td><td class="right">${l.qty}</td><td class="right">${l.unit}</td><td class="right">${fmt(l.priceEach)}</td><td class="right">${fmt(sub)}</td>`;
    body.appendChild(tr);
  });
  const t=document.createElement('div'); t.className='right'; t.style.fontWeight='700'; t.textContent=`Total (before tax): ${fmt(total)}`; host.appendChild(t);
  if (state.terms){ const terms=document.createElement('div'); terms.className='small'; terms.style.marginTop='8px'; terms.innerHTML = `<strong>Terms:</strong> ${state.terms}`; host.appendChild(terms); }
  window.scrollTo({top:host.offsetTop-60, behavior:'smooth'});
}

function openProposalForm(){
  hideAll(); const host=$('#proposal-form'); host.classList.remove('hidden'); host.innerHTML='';
  host.innerHTML = `
    <h2 class="titleline">Proposal & Agreement</h2>
    ${state.sowGlobal?`<div class="small"><strong>Scope of Work (Global):</strong> ${state.sowGlobal}</div>`:''}
    <ol id="sow-list"></ol>
    ${state.terms?`<div class="small" style="margin-top:8px"><strong>Terms:</strong> ${state.terms}</div>`:''}
    <div class="signature">
      <div class="sigline">Client Signature</div>
      <div class="sigline">Date</div>
    </div>
  `;
  const ol = $('#sow-list', host);
  state.lines.forEach(l=>{
    const li=document.createElement('li');
    let txt = `${l.description} — ${l.qty} ${l.unit} @ ${fmt(l.priceEach)} (Subtotal ${fmt((+l.qty||0)*(+l.priceEach||0))})`;
    if (l.sow) txt += `. Scope: ${l.sow}`;
    li.textContent = txt;
    ol.appendChild(li);
  });
  window.scrollTo({top:host.offsetTop-60, behavior:'smooth'});
}

async function exportCurrent(kind){
  let id = ['client-proposal','quote-sheet','proposal-form'].find(i=> !$('#'+i).classList.contains('hidden'));
  if (!id){ openQuoteSheet(); id='quote-sheet'; }
  const el = $('#'+id);
  const canvas = await html2canvas(el, {scale:2, backgroundColor:'#fff'});
  const img = canvas.toDataURL('image/png');
  if (kind==='png'){ const a=document.createElement('a'); a.href=img; a.download=id+'.png'; a.click(); return; }
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({orientation:'p', unit:'pt', format:'a4'});
  const pageWidth = pdf.internal.pageSize.getWidth();
  const ratio = canvas.width/canvas.height;
  const width = pageWidth-40, height = width/ratio;
  pdf.addImage(img,'PNG',20,20,width,height);
  pdf.save(id+'.pdf');
}

initUI();
