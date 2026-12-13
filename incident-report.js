(() => {
  const KEY = 'rangeOpsIncidentReportsV1';
  const $ = id => document.getElementById(id);
  const ids = ['irNumber','irDate','irEventDate','irEventTime','irLocation','irReporter','irTeam','irConditions','irLighting','irPhotos','irVideo','irSummary','irObservations','irOutcome','irRecommendations'];
  let currentId = null;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  const values = () => Object.fromEntries(ids.map(id => [id, $(id)?.value || '']));
  const fill = data => { ids.forEach(id => { if ($(id)) $(id).value = data?.[id] || ''; }); currentId = data?.id || null; };
  const clear = () => { $('incidentReportForm')?.reset(); $('irDate').value = new Date().toISOString().slice(0,10); currentId = null; };
  const render = () => {
    const host = $('irSavedList'); if (!host) return;
    const rows = read();
    host.replaceChildren();
    if (!rows.length) { const p=document.createElement('p'); p.className='tiny muted'; p.textContent='No saved reports yet.'; host.append(p); return; }
    rows.slice().reverse().forEach(row => {
      const b=document.createElement('button'); b.type='button'; b.className='secondary';
      b.textContent=(row.irNumber || 'Incident report')+' · '+(row.irDate || 'No date')+' · '+(row.irLocation || 'No location');
      b.addEventListener('click',()=>{ fill(row); $('irStatus').textContent='Loaded saved report. Make changes and save again.'; window.scrollTo(0,0); });
      host.append(b);
    });
  };
  window.initIncidentReport = () => { if (!$('irDate').value) $('irDate').value=new Date().toISOString().slice(0,10); render(); };
  $('incidentReportForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const rows=read(), data={...values(),id:currentId || (crypto.randomUUID?.() || String(Date.now())),updatedAt:new Date().toISOString()};
    const at=rows.findIndex(x=>x.id===data.id); if(at>=0) rows[at]=data; else rows.push(data);
    localStorage.setItem(KEY,JSON.stringify(rows)); currentId=data.id;
    $('irStatus').textContent='Report saved on this device.'; render();
  });
  $('irPrint')?.addEventListener('click',()=>window.print());
  $('irNew')?.addEventListener('click',()=>{clear();$('irStatus').textContent='New report ready.';});
  clear();
})();
