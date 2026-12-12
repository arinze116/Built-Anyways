'use strict';
const $ = (s, el = document) => el.querySelector(s);
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const RESULTS = ['Won','Placed','Submitted, did not place','Built, did not submit','Registered, did not build','Unknown, GitHub only'];
const SAMPLE_ENTRIES = [
  {event_name:'Lantern Tools Sprint',month:2,build:'A checklist that helps small repair shops hand over jobs.',days_spent:4.5,money_spent:{currency:'USD',amount:5.1},result:'Won',prize_won:{currency:'USD',amount:250},still_live:true,gave_you:'A reusable checklist component.',hardest_lesson:'Test the handover before adding export.',would_enter_again:'yes'},
  {event_name:'Side Street Data Jam',month:4,build:'A parser that cleans inconsistent inventory spreadsheets.',days_spent:3,money_spent:{currency:'NGN',amount:6000},result:'Placed',prize_won:{currency:'NGN',amount:5000},still_live:false,gave_you:'A reusable parser and test fixtures.',hardest_lesson:'Empty cells broke the demo.'},
  {event_name:'Wide Field Build Weekend',month:6,build:'A board for finding overlapping repair appointments.',days_spent:4,money_spent:{currency:'USD',amount:7.25},result:'Submitted, did not place',still_live:true,gave_you:'A public demo and a useful filter.',hardest_lesson:'Polished the calendar before checking the booking flow.'},
  {event_name:'Folding Chair Civic Sprint',month:8,build:'A list that turns community meeting notes into assigned tasks.',days_spent:2,result:'Submitted, did not place',still_live:false,hardest_lesson:'The demo depended on sample data I prepared by hand.'},
  {event_name:'After Hours Interface Jam',month:10,build:'A working library of mobile forms for repair bookings.',days_spent:4,money_spent:{currency:'NGN',amount:3000},result:'Built, did not submit',still_live:true,gave_you:'Reusable form components.',hardest_lesson:'Stacked deadlines and missed the upload.',would_enter_again:'only if it changes'},
  {event_name:'Porchlight Open Build',month:11,build:'Planned a browser tool for repeat bookings.',days_spent:0,result:'Registered, did not build',still_live:false,hardest_lesson:'I could not name a use for it after the event.',would_enter_again:'no'},
];
const SAMPLE_REPORT = {
  verdict_stamp:'Lost some, kept plenty',
  verdict_line:'A fictional sample year: one win, one placing, and a trail of reusable parts that outlived the events.',
  chapters:[
    {title:'The year in plain sight',body:'This sample builder entered six events and submitted four of them. The wins were small and real. The losses were not empty either, because most builds left behind a component, a demo, or a lesson with a name on it.'},
    {title:'Where the time went',body:'The expensive entries were not always the submitted ones. A polished calendar ate days before the booking flow was checked, and stacked deadlines turned a working forms library into a build that never got uploaded at all.'},
    {title:'What is still standing',body:'Three builds are still live, and the reusable parts matter more than the placings. The checklist, the parser, and the form components can all walk into client work tomorrow without asking a judge for permission first.'},
  ],
  patterns:[
    {title:'Polish before proof',finding:'The builder polished surfaces before testing the core flow, and said so in their own lessons.',evidence:['Wide Field Build Weekend: Hardest lesson: Polished the calendar before checking the booking flow.'],cost:'Days spent on shine that a ten minute test would have redirected.'},
    {title:'Deadlines stacked, uploads missed',finding:'Entries clustered until a finished build missed its own submission window.',evidence:['After Hours Interface Jam: Hardest lesson: Stacked deadlines and missed the upload.','After Hours Interface Jam: Result: Built, did not submit'],cost:'A working build earned no judging at all.'},
  ],
  salvage:[
    {event_name:'Lantern Tools Sprint',call:'Turn into client proof',reason:'It won and the checklist is reusable.',next_action:'Write the case study page (90 minutes)',keep_this:''},
    {event_name:'Side Street Data Jam',call:'Archive with pride',reason:'Placed, and the parser stands alone.',next_action:'Tag the repo and note the fixtures (30 minutes)',keep_this:''},
    {event_name:'Wide Field Build Weekend',call:'Keep alive',reason:'Still live with a useful filter.',next_action:'Test the booking flow end to end (60 minutes)',keep_this:''},
    {event_name:'Folding Chair Civic Sprint',call:'Kill it kindly',reason:'Demo depended on hand made data.',next_action:'Write down the task assignment idea (30 minutes)',keep_this:'Keep this: The demo depended on sample data I prepared by hand.'},
    {event_name:'After Hours Interface Jam',call:'Turn into client proof',reason:'Reusable forms, never judged, still live.',next_action:'Publish the component gallery page (90 minutes)',keep_this:''},
    {event_name:'Porchlight Open Build',call:'Kill it kindly',reason:'No use named after the event.',next_action:'Close the tab and the repo note (15 minutes)',keep_this:'Keep this: I could not name a use for it after the event.'},
  ],
  proof_bullets:['Won Lantern Tools Sprint with a live checklist','Placed at Side Street Data Jam','Three hackathon builds still live today','Reusable parser, forms, and checklist components','Submitted four of six entered events'],
  one_rule:'Next year I enter fewer, smaller rooms, and nothing gets polished before the core flow survives a stranger.',
  share_post:'My hackathon year, autopsied honestly: lost some, kept plenty. Built anyway.',
};

let entries = loadDraft();
let current = null; // {entries, totals, report, sample?}
let nextBet = null;
let githubData = null;

function loadDraft(){
  try{ const raw = localStorage.getItem('built-anyway-draft'); if(raw) return JSON.parse(raw); }catch(e){}
  return [];
}
function saveDraft(){ try{ localStorage.setItem('built-anyway-draft', JSON.stringify(entries)); }catch(e){} }
function esc(s){ return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function moneyText(m){ return m ? `${m.currency} ${Number(m.amount).toLocaleString()}` : ''; }

function computeTotals(list){
  const submittedResults = new Set(['Won','Placed','Submitted, did not place']);
  let days=0, submitted=0, placed=0, live=0, submittedDays=0, unknown=0;
  const spend={USD:0,NGN:0}, prizes={USD:0,NGN:0};
  for(const e of list){
    const d = Number(e.days_spent)||0; days+=d;
    if(submittedResults.has(e.result)){ submitted++; submittedDays+=d; }
    if(e.result==='Won'||e.result==='Placed') placed++;
    if(e.result==='Unknown, GitHub only') unknown++;
    if(e.still_live) live++;
    if(e.money_spent) spend[e.money_spent.currency]+=Math.round(e.money_spent.amount*100);
    if(e.prize_won) prizes[e.prize_won.currency]+=Math.round(e.prize_won.amount*100);
  }
  const div = o => ({USD:o.USD/100, NGN:o.NGN/100});
  return {entries:list.length, submitted, placed_or_won:placed, did_not_submit:list.length-submitted-unknown, unknown_result:unknown,
    days_spent:days, money_spent:div(spend), prize_won:div(prizes),
    net_money:{USD:(prizes.USD-spend.USD)/100, NGN:(prizes.NGN-spend.NGN)/100},
    live_builds:live, average_days_per_submitted_entry: submitted? submittedDays/submitted : null};
}
function totalsLine(t){
  const parts=[`${t.entries} entries`,`${t.submitted} submitted`,`${t.placed_or_won} placed or won`,
    `${t.did_not_submit} entries without a submission`,...(t.unknown_result?[`result unknown for ${t.unknown_result} GitHub entries`]:[]),`${t.days_spent} days recorded`,`${t.live_builds} still live`];
  for(const c of ['USD','NGN']){
    if(t.money_spent[c]||t.prize_won[c]) parts.push(`${c} spent ${t.money_spent[c].toLocaleString()}, won ${t.prize_won[c].toLocaleString()}, net ${t.net_money[c].toLocaleString()}`);
  }
  return parts.join(' · ');
}

function blankEntry(){ return {event_name:'',month:1,build:'',days_spent:1,result:'Submitted, did not place',still_live:false}; }

function renderEntries(){
  const wrap = $('#entries'); wrap.innerHTML='';
  entries.forEach((e,i)=>{
    const fs=document.createElement('fieldset'); fs.className='entry';
    fs.innerHTML = `<legend>Entry ${i+1}${e.event_name?': '+esc(e.event_name):''}</legend>
    <div class="grid2">
      <label>Event name <input data-f="event_name" maxlength="80" value="${esc(e.event_name)}" required></label>
      <label>Month <select data-f="month">${MONTHS.map((m,mi)=>`<option value="${mi+1}" ${e.month===mi+1?'selected':''}>${m}</option>`).join('')}</select></label>
    </div>
    <label>What you built <input data-f="build" maxlength="240" value="${esc(e.build)}" required></label>
    <div class="grid2">
      <label>Days spent, halves allowed <input data-f="days_spent" type="number" min="0" max="120" step="0.5" value="${esc(e.days_spent)}" required></label>
      <label>Result <select data-f="result">${RESULTS.map(r=>`<option ${e.result===r?'selected':''}>${r}</option>`).join('')}</select></label>
      <label>Money spent, optional <input data-f="spent_amount" type="number" min="0" step="any" value="${e.money_spent?esc(e.money_spent.amount):''}"></label>
      <label>Spent currency <select data-f="spent_currency"><option ${e.money_spent?.currency==='USD'?'selected':''}>USD</option><option ${e.money_spent?.currency==='NGN'?'selected':''}>NGN</option></select></label>
      <label>Prize won, optional <input data-f="prize_amount" type="number" min="0" step="any" value="${e.prize_won?esc(e.prize_won.amount):''}"></label>
      <label>Prize currency <select data-f="prize_currency"><option ${e.prize_won?.currency==='USD'?'selected':''}>USD</option><option ${e.prize_won?.currency==='NGN'?'selected':''}>NGN</option></select></label>
      <label>Still live? <select data-f="still_live"><option value="yes" ${e.still_live?'selected':''}>Yes</option><option value="no" ${!e.still_live?'selected':''}>No</option></select></label>
      <label>Live link, optional <input data-f="live_url" maxlength="300" value="${esc(e.live_url||'')}" inputmode="url"></label>
      <label>Repo link, optional <input data-f="repo_url" maxlength="300" value="${esc(e.repo_url||'')}" inputmode="url"></label>
      <label>Would you enter again? <select data-f="would_enter_again"><option value="">Not sure</option><option value="yes" ${e.would_enter_again==='yes'?'selected':''}>Yes</option><option value="no" ${e.would_enter_again==='no'?'selected':''}>No</option><option value="only if it changes" ${e.would_enter_again==='only if it changes'?'selected':''}>Only if it changes</option></select></label>
    </div>
    <label>What it gave you, optional <input data-f="gave_you" maxlength="240" value="${esc(e.gave_you||'')}" placeholder="Users, a client, a skill, a reusable component, nothing yet"></label>
    <label>Hardest lesson, optional <input data-f="hardest_lesson" maxlength="240" value="${esc(e.hardest_lesson||'')}"></label>
    <div class="row-actions">
      <button type="button" class="btn btn-plain" data-act="duplicate">Duplicate</button>
      <button type="button" class="btn btn-plain" data-act="delete">Delete</button>
    </div>`;
    fs.addEventListener('input', ev=>{
      const f=ev.target.dataset.f; if(!f) return;
      const v=ev.target.value;
      if(f==='month') e.month=Number(v);
      else if(f==='days_spent') e.days_spent=Number(v);
      else if(f==='still_live') e.still_live = v==='yes';
      else if(f==='spent_amount'||f==='spent_currency'){
        const amount = f==='spent_amount'? Number(v) : (e.money_spent?.amount||0);
        const currency = f==='spent_currency'? v : (e.money_spent?.currency||'USD');
        if(amount>0) e.money_spent={currency,amount}; else delete e.money_spent;
      } else if(f==='prize_amount'||f==='prize_currency'){
        const amount = f==='prize_amount'? Number(v) : (e.prize_won?.amount||0);
        const currency = f==='prize_currency'? v : (e.prize_won?.currency||'USD');
        if(amount>0) e.prize_won={currency,amount}; else delete e.prize_won;
      } else if(v) e[f]=v; else delete e[f];
      saveDraft(); renderRunning();
    });
    fs.addEventListener('click', ev=>{
      const act=ev.target.dataset.act; if(!act) return;
      if(act==='duplicate'){
        if(entries.length>=12) return showYearError('Twelve entries is the cap for one report. That is already a full year.');
        entries.splice(i+1,0,JSON.parse(JSON.stringify(e)));
      }
      if(act==='delete'){
        if((e.event_name||e.build) && !confirm(`Delete ${e.event_name||'this entry'}?`)) return;
        entries.splice(i,1);
      }
      saveDraft(); renderEntries();
    });
    wrap.appendChild(fs);
  });
  renderRunning();
}
function renderRunning(){
  $('#running-totals').textContent = entries.length ? totalsLine(computeTotals(entries)) : 'No entries yet.';
}
function showYearError(msg){ const el=$('#year-error'); el.textContent=msg; el.hidden=!msg; }

function validateLocal(){
  if(!entries.length) return 'Add at least one entry, or load the sample year.';
  if(entries.length>12) return 'Twelve entries is the cap for one report.';
  for(let i=0;i<entries.length;i++){
    const e=entries[i];
    if(!e.event_name?.trim()) return `Entry ${i+1}: event name is required.`;
    if(!e.build?.trim()) return `Entry ${i+1}: say what you built.`;
    if(!(Number(e.days_spent)>=0)) return `Entry ${i+1}: days spent must be zero or more.`;
  }
  return '';
}

function renderTotals(){
  const t=computeTotals(entries);
  const cards=[
    [t.entries,'entries'],[t.submitted,'submitted'],[t.placed_or_won,'placed or won'],
    [t.did_not_submit,'entries without a submission'],[t.days_spent,'days spent'],[t.live_builds,'builds still live'],
  ];
  for(const c of ['USD','NGN']){
    if(t.money_spent[c]||t.prize_won[c]){
      cards.push([`${c} ${t.money_spent[c].toLocaleString()}`,'money spent']);
      cards.push([`${c} ${t.prize_won[c].toLocaleString()}`,'prize money']);
      cards.push([`${c} ${t.net_money[c].toLocaleString()}`,'net money']);
    }
  }
  $('#totals-grid').innerHTML = cards.map(([v,l])=>`<div class="total"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('');
  const rate = t.submitted ? `${t.placed_or_won} of ${t.submitted} submitted entries placed.` : 'No submitted entries yet.';
  const avg = t.average_days_per_submitted_entry==null ? '' : ` Average ${Math.round(t.average_days_per_submitted_entry*10)/10} days per submitted entry.`;
  const mixed = (t.money_spent.USD||t.prize_won.USD)&&(t.money_spent.NGN||t.prize_won.NGN)
    ? ' You mixed USD and NGN, so money is shown per currency and never converted silently.' : '';
  $('#totals-note').textContent = rate+avg+mixed;
}

const CALL_CLASS={'Keep alive':'call-keep','Turn into client proof':'call-proof','Archive with pride':'call-archive','Kill it kindly':'call-kill'};
function renderReport(data, heading){
  current=data;
  const {report, totals} = data;
  $('#report-body').innerHTML = `
    <p class="kicker" style="color:var(--muted)">${esc(heading)}</p>
    <h2>Hackathon Autopsy</h2>
    <p class="verdict-stamp">${esc(report.verdict_stamp)}</p>
    <p class="verdict-line">${esc(report.verdict_line)}</p>
    <h3>The honest totals, computed in code</h3>
    <p class="evidence">${esc(totalsLine(totals))}</p>
    ${githubSection(data.github || report.github_year)}
    ${report.chapters.map((c,i)=>`<div class="chapter"><h3>${i+1}. ${esc(c.title)}</h3><p>${esc(c.body)}</p></div>`).join('')}
    <h3>Pattern findings, with evidence</h3>
    ${report.patterns.map((p,i)=>`<div class="finding"><h4>Finding ${i+1}: ${esc(p.title)}</h4><p>${esc(p.finding)}</p>
      ${p.evidence.map(ev=>`<p class="evidence">${esc(ev)}</p>`).join('')}
      <p><strong>What it cost:</strong> ${esc(p.cost)}</p></div>`).join('')}
    <h3>Salvage plan</h3>
    ${report.salvage.map(s=>`<div class="salvage-row"><p><span class="call ${CALL_CLASS[s.call]||''}">${esc(s.call)}</span>
      <strong>${esc(s.event_name)}</strong></p><p>${esc(s.reason)}</p>
      <p><strong>Next action:</strong> ${esc(s.next_action)}</p>
      ${s.keep_this?`<p>${esc(s.keep_this)}</p>`:''}</div>`).join('')}
    <h3>Proof bullets</h3>
    <ul>${report.proof_bullets.map(b=>`<li>${esc(b)}</li>`).join('')}</ul>
    <h3>One rule for next year</h3>
    <p class="one-rule">${esc(report.one_rule)}</p>
    <p class="note">Generated with Built Anyway. The narrative is written through Netlify AI Gateway; every number above is computed in code.</p>`;
  $('#save-result').textContent=''; $('#copy-result').textContent='';
}

function reportMarkdown(){
  const {report, totals, entries:list} = current;
  return `# Built Anyway: Hackathon Autopsy\n\n**Verdict:** ${report.verdict_stamp}\n\n${report.verdict_line}\n\n## Honest totals (computed in code)\n\n${totalsLine(totals)}\n\n${report.chapters.map((c,i)=>`## ${i+1}. ${c.title}\n\n${c.body}`).join('\n\n')}\n\n## Pattern findings\n\n${report.patterns.map((p,i)=>`### Finding ${i+1}: ${p.title}\n\n${p.finding}\n\nEvidence:\n${p.evidence.map(e=>`- ${e}`).join('\n')}\n\nWhat it cost: ${p.cost}`).join('\n\n')}\n\n## Salvage plan\n\n${report.salvage.map(s=>`- **${s.event_name}**: ${s.call}. ${s.reason} Next: ${s.next_action}${s.keep_this?` ${s.keep_this}`:''}`).join('\n')}\n\n## Proof bullets\n\n${report.proof_bullets.map(b=>`- ${b}`).join('\n')}\n\n## One rule for next year\n\n${report.one_rule}\n${nextBet?`\n## Next bet\n\n${nextBet.event_name||'Next event'}: ${nextBet.verdict}. Chance ${nextBet.chance_fraction} (${nextBet.chance_percent}%), expected prize ${nextBet.currency} ${nextBet.expected_prize}, ${nextBet.days} days${nextBet.time_cost!=null?`, time cost ${nextBet.currency} ${nextBet.time_cost}`:' (time kept in days, not priced)'}.\n`:''}\nEntries: ${list.map(e=>e.event_name).join(', ')}\n${(current.github||report.github_year)?`\n## GitHub year (public data, fetched ${String((current.github||report.github_year).fetched_at).slice(0,10)})\n\n@${(current.github||report.github_year).profile.login}: ${(current.github||report.github_year).totals.active_in_year} public repos active in ${(current.github||report.github_year).year}, ${(current.github||report.github_year).totals.created_in_year} created, ${(current.github||report.github_year).totals.detected_hackathon_builds} detected possible hackathon builds (keyword heuristic, not certain), ${(current.github||report.github_year).totals.still_live} with a live homepage. Results, prizes, days and money are not on GitHub and stay unknown unless added.\n`:''}`;
}

async function copyText(text, label){
  try{ await navigator.clipboard.writeText(text); $('#copy-result').textContent=`${label} copied.`; }
  catch(e){ $('#copy-result').textContent='Copy failed in this browser. Select the text and copy it by hand.'; }
}

function show(view){
  for(const v of ['home','github','year','totals','report','next-bet']){
    $('#view-'+v).hidden = v!==view;
  }
  window.scrollTo(0,0);
}
async function route(){
  const saved = location.pathname.match(/^\/r\/([0-9a-f]{24})$/);
  if(saved){
    show('report');
    $('#report-actions').hidden=true;
    $('#report-body').innerHTML='<p>Loading saved report...</p>';
    try{
      const res=await fetch(`/api/reports/${saved[1]}`);
      const data=await res.json();
      if(!res.ok) throw new Error(data.error||'Could not load that report.');
      renderReport(data,'Saved report, shared by its builder');
      $('#report-actions').hidden=false;
      $('#save-report').hidden=true;
    }catch(err){ $('#report-body').innerHTML=`<p class="error" role="alert">${esc(err.message)}</p><p><a href="#sample">Read the sample report instead</a></p>`; }
    return;
  }
  $('#report-actions').hidden=false; $('#save-report').hidden=false;
  const hash=location.hash.replace('#','')||'home';
  if(hash==='sample'){
    renderReport({entries:SAMPLE_ENTRIES, totals:computeTotals(SAMPLE_ENTRIES), report:SAMPLE_REPORT},
      'Sample report · fictional sample builder, not a real record');
    show('report'); return;
  }
  if(hash==='github' && githubData){ show('github'); return; }
  if(hash==='year'){ renderEntries(); show('year'); return; }
  if(hash==='totals'){ const err=validateLocal(); if(err){ showYearError(err); renderEntries(); show('year'); return; } renderTotals(); show('totals'); return; }
  if(hash==='report' && current){ show('report'); return; }
  if(hash==='next-bet'){ show('next-bet'); return; }
  show('home');
}
window.addEventListener('hashchange', route);

$('#load-sample').addEventListener('click', ()=>{ entries=JSON.parse(JSON.stringify(SAMPLE_ENTRIES)); saveDraft(); showYearError(''); renderEntries(); });
$('#add-entry').addEventListener('click', ()=>{
  if(entries.length>=12) return showYearError('Twelve entries is the cap for one report. That is already a full year.');
  entries.push(blankEntry()); saveDraft(); renderEntries();
});
$('#to-totals').addEventListener('click', ()=>{
  const err=validateLocal(); if(err){ showYearError(err); return; }
  showYearError(''); location.hash='totals';
});
$('#run-autopsy').addEventListener('click', async ()=>{
  const btn=$('#run-autopsy'), status=$('#run-status'), errBox=$('#run-error');
  errBox.hidden=true; btn.disabled=true; status.hidden=false;
  const steps=['Reading your year...','Looking for the pattern...','Making the salvage calls...'];
  let step=0; status.textContent=steps[0];
  const timer=setInterval(()=>{ step=Math.min(step+1,steps.length-1); status.textContent=steps[step]; },4000);
  try{
    const res=await fetch('/api/autopsy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({entries, github_username:githubData?.profile?.login})});
    const data=await res.json();
    if(!res.ok) throw new Error(data.error||'The autopsy could not run.');
    renderReport(data,'Your report');
    location.hash='report'; show('report');
  }catch(err){
    errBox.textContent=err.message+' Your entries are saved in this browser.';
    errBox.hidden=false;
  }finally{ clearInterval(timer); status.hidden=true; btn.disabled=false; }
});
$('#save-report').addEventListener('click', async ()=>{
  if(!current) return;
  const btn=$('#save-report'); btn.disabled=true;
  try{
    const res=await fetch('/api/reports',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({entries:current.entries, report:current.report, next_bet:nextBet, github:current.github||current.report.github_year})});
    const data=await res.json();
    if(!res.ok) throw new Error(data.error||'Save failed.');
    const link=location.origin+data.url;
    $('#save-result').innerHTML=`Saved. Shareable link: <a href="${esc(data.url)}">${esc(link)}</a><br>
      Delete token, shown once, keep it private: <code>${esc(data.delete_token)}</code>
      <button type="button" class="btn btn-plain" id="delete-saved">Delete this saved report</button>`;
    $('#delete-saved').addEventListener('click', async ()=>{
      if(!confirm('Delete this saved report for good?')) return;
      const del=await fetch(`/api/reports/${data.slug}`,{method:'DELETE',headers:{'x-delete-token':data.delete_token}});
      const out=await del.json();
      $('#save-result').textContent = del.ok ? 'Saved report deleted.' : (out.error||'Delete failed.');
    });
  }catch(err){ $('#save-result').textContent=err.message; }
  finally{ btn.disabled=false; }
});
$('#copy-bullets').addEventListener('click', ()=>current&&copyText(current.report.proof_bullets.map(b=>`- ${b}`).join('\n'),'Proof bullets'));
$('#copy-rule').addEventListener('click', ()=>current&&copyText(current.report.one_rule,'One rule'));
$('#copy-share').addEventListener('click', ()=>current&&copyText(current.report.share_post,'Share post'));
$('#download-md').addEventListener('click', ()=>{
  if(!current) return;
  const blob=new Blob([reportMarkdown()],{type:'text/markdown'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='built-anyway-autopsy.md'; a.click();
  URL.revokeObjectURL(a.href);
});

const PRESETS={
  small:{event_name:'Example small niche event',currency:'USD',prize_pool:20000,prizes:5,entrants:80,days:4,entry_cost:0,day_value:100,free_to_build:true,worth_if_loses:true},
  huge:{event_name:'Example huge open event',currency:'USD',prize_pool:100000,prizes:10,entrants:5000,days:10,entry_cost:0,day_value:100,free_to_build:true,worth_if_loses:false},
};
document.querySelectorAll('.preset').forEach(btn=>btn.addEventListener('click',()=>{
  const p=PRESETS[btn.dataset.preset], form=$('#ev-form');
  for(const [k,v] of Object.entries(p)){
    const field=form.elements[k]; if(!field) continue;
    if(field.type==='checkbox') field.checked=v; else field.value=v;
  }
  form.requestSubmit();
}));
$('#ev-form').addEventListener('submit', async ev=>{
  ev.preventDefault();
  const form=ev.target, errBox=$('#ev-error'); errBox.hidden=true;
  const body={event_name:form.event_name.value, currency:form.currency.value,
    prize_pool:Number(form.prize_pool.value), prizes:Number(form.prizes.value),
    entrants:Number(form.entrants.value), days:Number(form.days.value),
    entry_cost:form.entry_cost.value===''?0:Number(form.entry_cost.value),
    day_value:form.day_value.value===''?null:Number(form.day_value.value),
    free_to_build:form.free_to_build.checked, worth_if_loses:form.worth_if_loses.checked};
  try{
    const res=await fetch('/api/next-bet',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const data=await res.json();
    if(!res.ok) throw new Error(data.error||'Check the inputs.');
    nextBet=data;
    const cur=data.currency;
    $('#ev-result').innerHTML=`
      <p class="ev-verdict">Verdict: ${esc(data.verdict)}${data.event_name?` for ${esc(data.event_name)}`:''}</p>
      <table class="working"><caption class="note">The working, in plain sight</caption>
      <tr><td>Chance of a prize</td><td>${esc(data.chance_fraction)} = ${data.chance_percent}%</td></tr>
      <tr><td>Average prize</td><td>${cur} ${data.average_prize.toLocaleString()}</td></tr>
      <tr><td>Expected prize value</td><td>${cur} ${data.expected_prize.toLocaleString()}</td></tr>
      <tr><td>Time it costs</td><td>${data.days} days${data.time_cost!=null?` = ${cur} ${data.time_cost.toLocaleString()}`:' (not priced, no day value given)'}</td></tr>
      <tr><td>Entry cost</td><td>${cur} ${data.entry_cost.toLocaleString()}</td></tr>
      <tr><td>Expected value after costs</td><td>${cur} ${data.net.toLocaleString()}${data.time_cost==null?' before pricing your time':''}</td></tr>
      <tr><td>Free to build?</td><td>${data.free_to_build?'Yes':'No'}</td></tr>
      <tr><td>Worth having if it wins nothing?</td><td>${data.worth_if_loses?'Yes':'No'}</td></tr></table>
      ${data.conditions.length?`<h3>Conditions</h3><ul>${data.conditions.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>`:''}
      <p class="note">${esc(data.note)}</p>`;
  }catch(err){ errBox.textContent=err.message; errBox.hidden=false; }
});


function githubSection(g){
  if(!g?.profile) return '';
  const t=g.totals, max=Math.max(1,...g.timeline.map(m=>m.created+m.pushed));
  return `<div class="github-year">
    <h3>Your GitHub year, from public data</h3>
    <div class="profile-card">
      <img src="${esc(g.profile.avatar_url)}" alt="" width="72" height="72" loading="lazy">
      <div><p class="profile-name">${esc(g.profile.name)} <span class="note">@${esc(g.profile.login)}</span></p>
      <p class="note">${g.profile.followers} followers · ${g.profile.public_repos} public repos · fetched ${esc(String(g.fetched_at).slice(0,10))}</p>
      ${g.profile.bio?`<p>${esc(g.profile.bio)}</p>`:''}</div>
    </div>
    <div class="totals-grid">
      <div class="total"><b>${t.active_in_year}</b><span>public repos active in ${g.year}</span></div>
      <div class="total"><b>${t.created_in_year}</b><span>repos created in ${g.year}</span></div>
      <div class="total"><b>${t.detected_hackathon_builds}</b><span>detected possible hackathon builds</span></div>
      <div class="total"><b>${t.still_live}</b><span>active repos with a live homepage</span></div>
      <div class="total"><b>${t.stars_on_active}</b><span>stars on active repos</span></div>
    </div>
    <h4>${g.year} by month, repos created and pushed</h4>
    <div class="timeline" role="img" aria-label="Monthly GitHub activity in ${g.year}">
      ${g.timeline.map(m=>`<div class="tl-col" title="${MONTHS[m.month-1]}: ${m.created} created, ${m.pushed} pushed"><div class="tl-bars"><i class="tl-created" style="height:${Math.round(m.created/max*100)}%"></i><i class="tl-pushed" style="height:${Math.round(m.pushed/max*100)}%"></i></div><span>${MONTHS[m.month-1].slice(0,3)}</span></div>`).join('')}
    </div>
    ${g.languages.length?`<p><strong>Language mix on active repos:</strong> ${g.languages.slice(0,8).map(l=>`${esc(l.language)} (${l.repos})`).join(' · ')}</p>`:''}
    ${g.detected.length?`<h4>Detected possible hackathon builds</h4>
      <p class="note">Keyword heuristic over name, description and topics. Detected, not certain. Correct anything wrong in the editor.</p>
      ${g.detected.map(r=>`<div class="salvage-row"><p><strong><a href="${esc(r.html_url)}">${esc(r.name)}</a></strong>
        <span class="call call-archive">${esc(r.hackathon_signals.join(', '))}</span></p>
        ${r.description?`<p>${esc(r.description)}</p>`:''}
        <p class="note">${r.language?esc(r.language)+' · ':''}${r.stars} stars${r.homepage?` · <a href="${esc(r.homepage)}">live homepage</a>`:''}${r.archived?' · archived':''}</p></div>`).join('')}`
      :'<p>No hackathon keyword signals found in active public repos. Your builds may be private, or named without hackathon words. Add them in the editor.</p>'}
    <p class="note">${g.limits.map(esc).join(' ')}</p>
  </div>`;
}

function renderGithubPreview(){
  $('#github-body').innerHTML = `<h2>Your GitHub year</h2>` + githubSection(githubData) +
    `<p class="evidence">Prefilled ${githubData.entries.length} editable entries from public repos. Result, prize, days and money stay unknown until you add them.</p>`;
}

async function runGithubAutopsy(){
  const btn=$('#github-autopsy'), status=$('#github-run-status'), errBox=$('#github-run-error');
  errBox.hidden=true; btn.disabled=true; status.hidden=false;
  const steps=['Reading your GitHub year...','Looking for the pattern...','Making the salvage calls...'];
  let step=0; status.textContent=steps[0];
  const timer=setInterval(()=>{ step=Math.min(step+1,steps.length-1); status.textContent=steps[step]; },4000);
  try{
    const res=await fetch('/api/autopsy',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({entries, github_username:githubData.profile.login})});
    const data=await res.json();
    if(!res.ok) throw new Error(data.error||'The autopsy could not run.');
    if(!data.github) data.github=githubData;
    renderReport(data,'Your GitHub year, autopsied');
    location.hash='report'; show('report');
  }catch(err){
    errBox.textContent=err.message; errBox.hidden=false;
  }finally{ clearInterval(timer); status.hidden=true; btn.disabled=false; }
}

$('#github-form').addEventListener('submit', async ev=>{
  ev.preventDefault();
  const input=$('#github-username'), btn=$('#github-go');
  const errBox=$('#github-error'), status=$('#github-status');
  errBox.hidden=true; status.hidden=false; btn.disabled=true;
  status.textContent='Reading public GitHub repos...';
  try{
    const res=await fetch(`/api/github-year?username=${encodeURIComponent(input.value)}`);
    const data=await res.json();
    if(!res.ok) throw new Error(data.error||'GitHub lookup failed.');
    githubData=data;
    entries=JSON.parse(JSON.stringify(data.entries));
    saveDraft();
    renderGithubPreview();
    location.hash='github'; show('github');
  }catch(err){
    errBox.textContent=err.message; errBox.hidden=false;
  }finally{ status.hidden=true; btn.disabled=false; }
});
$('#github-autopsy').addEventListener('click', runGithubAutopsy);
$('#github-edit').addEventListener('click', ()=>{ location.hash='year'; });

route();

/* 3D hero tilt: pointer only, disabled for touch and reduced motion */
(function(){
  const stack=document.getElementById('hero-stack');
  if(!stack) return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if(!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const scene=stack.parentElement; let raf=0;
  scene.addEventListener('pointermove',e=>{
    const r=scene.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width-.5, y=(e.clientY-r.top)/r.height-.5;
    cancelAnimationFrame(raf);
    raf=requestAnimationFrame(()=>{ stack.style.transform=`rotateX(${9-y*14}deg) rotateY(${-13+x*18}deg)`; });
  });
  scene.addEventListener('pointerleave',()=>{ stack.style.transform=''; });
})();
