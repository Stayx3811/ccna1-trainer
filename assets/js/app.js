window.DATA = {};
window.App = (function(){
  const main = () => document.getElementById('main');
  let route = { v:'home', p:{} };

  const NAV = [
    ['home',    'Accueil',            'i-home',   'Progression'],
    ['module',  'Par module',         'i-layers', 'Entraînement'],
    ['quick',   'Session rapide',     'i-target', 'Entraînement'],
    ['revision','Mes erreurs',        'i-repeat', 'Entraînement'],
    ['cp',      'Bilans',             'i-flag',   'Examens'],
    ['exam',    'Examen blanc',       'i-clock',  'Examens'],
    ['cours',   'Cours & définitions','i-book',   'Comprendre'],
    ['flash',   'Flashcards',         'i-cards',  'Comprendre'],
    ['tables',  'Tables à compléter', 'i-list',   'Comprendre'],
    ['jeux',    'Mini-jeux 3D',       'i-cube',   'Comprendre'],
    ['term',    'Terminal Cisco',     'i-term',   'Pratique'],
    ['subnet',  'Sous-réseaux',       'i-calc',   'Pratique'],
    ['ipv6',    'IPv6',               'i-calc',   'Pratique'],
    ['labs',    'Labs guidés',        'i-wrench', 'Pratique'],
    ['cmd',     'Commandes IOS',      'i-term',   'Pratique'],
    ['stats',   'Statistiques',       'i-chart',  'Progression']
  ];

  function icon(id, cls){ return `<svg class="${cls||''}"><use href="#${id}"/></svg>`; }
  function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
  function pick(a,n){ return shuffle(a).slice(0,n); }
  function fmtTime(s){ const m=Math.floor(s/60), r=s%60; return m+':'+String(r).padStart(2,'0'); }

  function buildNav(){
    const nav = document.getElementById('nav');
    let html = '', grp = null;
    NAV.forEach(([v,label,ic,g])=>{
      if(g!==grp){ html += `<div class="navgrp">${g}</div>`; grp=g; }
      html += `<button class="nav${route.v===v?' on':''}" data-v="${v}">${icon(ic)}<span>${label}</span></button>`;
    });
    nav.innerHTML = html;
    nav.querySelectorAll('.nav').forEach(b=>b.onclick=()=>go(b.dataset.v));
    const actif = nav.querySelector('.on');
    if (actif) nav.scrollLeft = actif.offsetLeft - nav.clientWidth/2 + actif.offsetWidth/2;   // bande du téléphone
  }

  function initTheme(){
    let t = 'light';
    try { t = localStorage.getItem('ccna1.theme') || 'light'; } catch(e){}
    document.documentElement.setAttribute('data-theme', t);
    const b = document.getElementById('theme');
    if (b) b.innerHTML = (t==='dark'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg><span>Thème clair</span>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg><span>Thème sombre</span>');
  }
  function toggleTheme(){
    const cur = document.documentElement.getAttribute('data-theme')==='dark' ? 'light' : 'dark';
    try { localStorage.setItem('ccna1.theme', cur); } catch(e){}
    document.documentElement.setAttribute('data-theme', cur);
    initTheme(); go(route.v, route.p);
  }

  function refreshXp(){
    const lp = Store.levelProg();
    document.getElementById('lvl').textContent = 'Niveau '+lp.l;
    document.getElementById('xp').textContent = Store.s.xp+' XP';
    document.getElementById('xpb').style.width = lp.pct+'%';
    document.getElementById('streak').textContent = (Store.s.streak||0)+' j';
  }

  const views = {};
  function register(name, fn){ views[name] = fn; }

  window.__timers = window.__timers || [];
  function clearTimers(){ window.__timers.forEach(t=>clearInterval(t)); window.__timers = []; }

  function go(v, p){
    clearTimers();
    document.onkeydown = null;
    route = { v, p: p||{} };
    location.hash = v;
    buildNav(); refreshXp();
    main().scrollTop = 0; window.scrollTo(0,0);
    (views[v] || views.home)(main(), route.p);
  }

  function toast(msg){
    const d = document.createElement('div');
    d.className='toast'; d.textContent=msg; document.body.appendChild(d);
    setTimeout(()=>d.remove(), 2200);
  }

  /* --- sélection de questions --- */
  function qByModule(m){ return DATA.questions.filter(q => (q.mods||[]).includes(+m)); }
  function qBySrc(k){ return DATA.questions.filter(q => q.src===k); }
  function modTitle(n){ const m = DATA.modules.find(x=>x.n===+n); return m ? m.title : ('Module '+n); }

  /* --- vue Accueil --- */
  register('home', function(root){
    const S = Store.s;
    const totalQ = DATA.questions.length;
    const vus = Object.keys(S.seen).length;
    const wrong = S.wrong.length;
    const jours = S.examen ? Math.ceil((new Date(S.examen) - new Date())/864e5) : null;
    const mods = DATA.modules.map(m=>({m, total:qByModule(m.n).length, mast:Store.mastery(m.n, qByModule(m.n).length)}));
    const weak = mods.filter(x=>x.mast<60).sort((a,b)=>a.mast-b.mast).slice(0,4);
    root.innerHTML = `
      <h1>Réviser le CCNA 1</h1>
      <p class="sub">${totalQ} questions, 17 modules · <label>${jours===null?'date de ton examen':jours>0?`examen dans <b>${jours} jour${jours>1?'s':''}</b>`:'examen passé'}
        <input type="date" id="exdate" value="${esc(S.examen)}" aria-label="Date de l'examen"></label></p>
      <div class="grid g4">
        <div class="card"><div class="stat">${vus}<small> / ${totalQ}</small></div><p>questions vues</p></div>
        <div class="card"><div class="stat">${wrong}</div><p>à revoir</p></div>
        <div class="card"><div class="stat">${Store.levelProg().l}</div><p>niveau · ${S.xp} XP</p></div>
        <div class="card"><div class="stat">${S.streak||0}<small> j</small></div><p>série en cours</p></div>
      </div>
      <h2>Reprendre</h2>
      <div class="grid g2">
        <div class="card clk" data-go="quick"><h4>Session rapide — 15 questions</h4><p>Tirage pondéré : ce que tu rates le plus revient en premier.</p></div>
        <div class="card clk" data-go="revision"><h4>Mes erreurs (${wrong})</h4><p>Reprend uniquement les questions ratées, jusqu'à ce qu'elles passent.</p></div>
        <div class="card clk" data-go="term"><h4>Terminal Cisco</h4><p>Scénarios de configuration validés commande par commande.</p></div>
        <div class="card clk" data-go="subnet"><h4>Découpage de sous-réseaux</h4><p>Générateur infini, chronométré, correction pas à pas.</p></div>
        <div class="card clk" data-go="jeux"><h4>Mini-jeux 3D</h4><p>Tour OSI, atelier câblage, bloc d'adresses — cinq niveaux chacun.</p></div>
      </div>
      <h2>Modules les plus fragiles</h2>
      <div class="grid g2">
        ${weak.map(x=>`<div class="card clk" data-mod="${x.m.n}">
          <div class="row"><h4>Module ${x.m.n} — ${esc(x.m.title)}</h4><div class="sp"></div><span class="chip">${x.mast}%</span></div>
          <div class="bar" style="margin-top:8px"><i style="width:${x.mast}%"></i></div>
          <p style="margin-top:8px">${x.total} questions disponibles</p></div>`).join('')}
      </div>`;
    root.querySelector('#exdate').onchange = e=>{ S.examen = e.target.value; Store.save(); go('home'); };
    root.querySelectorAll('[data-go]').forEach(e=>e.onclick=()=>go(e.dataset.go));
    root.querySelectorAll('[data-mod]').forEach(e=>e.onclick=()=>go('module',{mod:+e.dataset.mod}));
  });

  /* --- vue statistiques --- */
  register('stats', function(root){
    const S = Store.s;
    const rows = DATA.modules.map(m=>{
      const t = qByModule(m.n).length, st = S.modStats[m.n]||{ok:0,ko:0};
      return {n:m.n, title:m.title, t, ok:st.ok, ko:st.ko, mast:Store.mastery(m.n,t)};
    });
    root.innerHTML = `
      <h1>Statistiques</h1>
      <p class="sub">Tout est stocké dans ton navigateur, rien ne sort de ta machine.</p>
      <table>
        <thead><tr><th>Module</th><th>Questions</th><th>Justes</th><th>Ratées</th><th>Maîtrise</th></tr></thead>
        <tbody>${rows.map(r=>`<tr><td>${r.n} — ${esc(r.title)}</td><td>${r.t}</td><td>${r.ok}</td><td>${r.ko}</td>
          <td><div class="row"><div class="bar" style="flex:1;min-width:70px"><i style="width:${r.mast}%"></i></div><span class="muted">${r.mast}%</span></div></td></tr>`).join('')}</tbody>
      </table>
      <h2>Drills</h2>
      <table><thead><tr><th>Type</th><th>Justes</th><th>Ratés</th></tr></thead><tbody>
        ${Object.entries(S.drills).map(([k,v])=>`<tr><td>${({subnet:'Sous-réseaux',ipv6:'IPv6',osi:'Tables',cmd:'Commandes IOS'})[k]||k}</td><td>${v.ok}</td><td>${v.ko}</td></tr>`).join('')}
      </tbody></table>
      <h2>Examens passés</h2>
      ${S.exams.length ? `<table><thead><tr><th>Date</th><th>Épreuve</th><th>Score</th><th>Durée</th></tr></thead><tbody>
        ${S.exams.map(e=>`<tr><td>${e.date}</td><td>${esc(e.mode)}</td><td>${e.score} / ${e.total} — ${Math.round(e.score/e.total*100)}%</td><td>${fmtTime(e.sec)}</td></tr>`).join('')}
      </tbody></table>` : '<p class="muted">Aucun examen passé pour l\'instant.</p>'}
      <h2>Emporter ma progression sur un autre PC</h2>
      <p class="sub">Le plus simple : <b>copier</b> ici, enregistrer le texte dans une note synchronisée ou un mail,
      puis <b>coller</b> sur l'autre machine.</p>
      <div class="row">
        <button class="btn" id="cop">Copier ma progression</button>
        <button class="btn sec" id="pas">Coller une progression</button>
        <button class="btn gho" id="exp">Exporter en fichier</button>
        <button class="btn gho" id="imp">Importer un fichier</button>
        <button class="btn gho" id="rst">Tout remettre à zéro</button>
      </div>
      <div id="pastebox" style="display:none;margin-top:12px">
        <textarea id="pt" rows="5" placeholder="colle ici le texte copié depuis l'autre machine"
          style="width:100%;background:var(--bg2);border:1px solid var(--line);color:var(--tx);border-radius:8px;padding:10px;font-family:var(--mono);font-size:12px"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn" id="pok">Charger</button>
          <button class="btn gho" id="pno">Annuler</button></div>
      </div>
      <input type="file" id="f" accept="application/json" style="display:none">`;
    root.querySelector('#cop').onclick = async ()=>{
      const txt = Store.export();
      try { await navigator.clipboard.writeText(txt); toast('Progression copiée, colle-la sur l\'autre machine'); }
      catch(e){
        const ta = document.createElement('textarea');
        ta.value = txt; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); toast('Progression copiée'); } catch(e2){ toast('Copie refusée par le navigateur'); }
        ta.remove();
      }
    };
    root.querySelector('#pas').onclick = ()=>{
      const b = root.querySelector('#pastebox');
      b.style.display = 'block'; root.querySelector('#pt').focus();
    };
    root.querySelector('#pno').onclick = ()=>{ root.querySelector('#pastebox').style.display='none'; };
    root.querySelector('#pok').onclick = ()=>{
      const v = root.querySelector('#pt').value.trim();
      if (Store.import(v)){ toast('Progression chargée'); go('stats'); }
      else toast('Texte illisible, recopie tout le bloc');
    };
    root.querySelector('#exp').onclick = ()=>{
      const b = new Blob([Store.export()], {type:'application/json'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download='ccna1-progression.json'; a.click();
    };
    root.querySelector('#imp').onclick = ()=>root.querySelector('#f').click();
    root.querySelector('#f').onchange = e=>{
      const fr = new FileReader();
      fr.onload = ()=>{ toast(Store.import(fr.result)?'Progression importée':'Fichier illisible'); go('stats'); };
      fr.readAsText(e.target.files[0]);
    };
    root.querySelector('#rst').onclick = ()=>{ if(confirm('Effacer toute la progression ?')){ Store.reset(); go('home'); } };
  });

  async function boot(){
    let q, m, l;
    if (window.__DATA){                      // version autonome : données embarquées
      q = window.__DATA.q; m = window.__DATA.m; l = window.__DATA.l;
    } else {                                  // version serveur local
      [q, m, l] = await Promise.all([
        fetch('data/questions.json').then(r=>r.json()),
        fetch('data/modules.json').then(r=>r.json()),
        fetch('data/labs.json').then(r=>r.json())
      ]);
    }
    DATA.questions = q.questions; DATA.sources = q.sources;
    DATA.modules = m.modules; DATA.cloze = m.cloze;
    DATA.labs = l.labs; DATA.cli = l.cli;
    Store.touchDay();
    initTheme();
    const tb = document.getElementById('theme');
    if (tb) tb.onclick = toggleTheme;
    const start = (location.hash||'').replace('#','') || 'home';
    go(views[start] ? start : 'home');
  }

  return { go, register, clearTimers, initTheme, icon, esc, shuffle, pick, fmtTime, toast, qByModule, qBySrc, modTitle, refreshXp, boot };
})();

window.addEventListener('DOMContentLoaded', ()=>{
  App.boot().catch(e=>{
    document.getElementById('main').innerHTML =
      '<h1>Données introuvables</h1><p class="sub"><code>index.html</code> ne s\'ouvre pas d\'un double-clic : lance <code>lancer.sh</code> ou <code>lancer.bat</code>, ou utilise le fichier unique <code>ccna1-trainer.html</code>.</p><pre>'+App.esc(e.message)+'</pre>';
  });
});
