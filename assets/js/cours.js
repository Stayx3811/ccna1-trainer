(function(){
  const E = App.esc;

  App.register('cours', function(root, p){
    const m = p.mod || null;
    if (m) return showModule(root, m);
    root.innerHTML = `
      <h1>Cours & définitions</h1>
      <p class="sub">Une fiche de synthèse par module, et un index des notions surlignées dans les fiches.</p>
      <div class="row" style="margin-bottom:16px">
        <button class="btn sec" id="tabM">Fiches par module</button>
        <button class="btn gho" id="tabD">Index des définitions</button>
      </div>
      <div id="zone"></div>`;
    const zone = root.querySelector('#zone');
    const showList = ()=>{
      zone.innerHTML = `<div class="grid g2">${DATA.modules.map(mo=>`
        <div class="card clk" data-m="${mo.n}">
          <h4>Module ${mo.n} — ${E(mo.title)}</h4>
          <p>${E((mo.savoirFaire||[])[0]||'')}</p>
          <p class="muted" style="margin-top:8px">${(mo.pieges||[]).length} pièges QCM · ${(mo.flash||[]).length} questions d'auto-test</p>
        </div>`).join('')}</div>`;
      zone.querySelectorAll('[data-m]').forEach(el=>el.onclick=()=>showModule(root, +el.dataset.m));
    };
    const showDefs = ()=>{
      const seen = new Map();
      DATA.cloze.forEach(c=>{
        const k = c.answer.toLowerCase().replace(/[`*]/g,'').trim();
        if (!seen.has(k)) seen.set(k, {term:c.answer.replace(/[`*]/g,''), mods:new Set([c.mod]), ex:c.full});
        else seen.get(k).mods.add(c.mod);
      });
      const items = [...seen.values()].sort((a,b)=>a.term.localeCompare(b.term,'fr'));
      zone.innerHTML = `
        <div class="row" style="margin-bottom:12px">
          <input type="text" id="q" placeholder="chercher une notion : ARP, SLAAC, fenêtre glissante…" style="flex:1;min-width:240px;font-family:var(--sans)">
          <span class="chip" id="cnt">${items.length} notions</span>
        </div>
        <div id="res"></div>`;
      const res = zone.querySelector('#res');
      const draw = (f)=>{
        const fl = f ? items.filter(i=>(i.term+' '+i.ex).toLowerCase().includes(f.toLowerCase())) : items;
        zone.querySelector('#cnt').textContent = fl.length+' notions';
        res.innerHTML = fl.slice(0,300).map(i=>`
          <div class="card" style="margin-bottom:8px">
            <div class="row"><b>${MD.inline(i.term)}</b><div class="sp"></div>
              ${[...i.mods].sort((a,b)=>a-b).map(m=>`<span class="chip">M${m}</span>`).join('')}</div>
            <p style="margin-top:6px;color:var(--tx2)">${MD.inline(i.ex)}</p>
          </div>`).join('') || '<p class="muted">Rien trouvé.</p>';
      };
      draw('');
      zone.querySelector('#q').oninput = e=>draw(e.target.value);
    };
    root.querySelector('#tabM').onclick = ()=>{ root.querySelector('#tabM').className='btn sec'; root.querySelector('#tabD').className='btn gho'; showList(); };
    root.querySelector('#tabD').onclick = ()=>{ root.querySelector('#tabD').className='btn sec'; root.querySelector('#tabM').className='btn gho'; showDefs(); };
    showList();
  });

  function showModule(root, n){
    const m = DATA.modules.find(x=>x.n===n);
    const qn = App.qByModule(n).length;
    root.innerHTML = `
      <div class="row"><button class="btn gho" id="back">Retour</button>
        <div class="sp"></div>
        <button class="btn sec" id="prev" ${n<=1?'disabled':''}>Module ${n-1}</button>
        <button class="btn sec" id="next" ${n>=17?'disabled':''}>Module ${n+1}</button></div>
      <h1 style="margin-top:14px">Module ${n} — ${E(m.title)}</h1>
      <p class="sub">Fiche de synthèse · ${qn} questions disponibles sur ce module</p>
      ${m.savoirFaire && m.savoirFaire.length?`<div class="callout info"><div class="ct">Ce qu'il faut savoir faire</div><ul>${m.savoirFaire.map(x=>'<li>'+MD.inline(x)+'</li>').join('')}</ul></div>`:''}
      <div class="mdbody">
        <h2>Le socle</h2>${MD.render(m.socle||'')}
        ${m.tables?'<h2>Tableaux de référence</h2>'+MD.render(m.tables):''}
        ${m.cli?'<h2>CLI à connaître par cœur</h2>'+MD.render(m.cli):''}
      </div>
      ${m.pieges && m.pieges.length?`<div class="callout warn2"><div class="ct">Pièges QCM</div><ul>${m.pieges.map(x=>'<li>'+MD.inline(x)+'</li>').join('')}</ul></div>`:''}
      ${m.mnemo && m.mnemo.length?`<div class="callout tip"><div class="ct">Mnémotechnique</div>${MD.render(m.mnemo.join('\n'))}</div>`:''}
      ${m.flash && m.flash.length?`<h2>Auto-test</h2><div id="auto"></div>`:''}
      <div class="row" style="margin-top:22px">
        <button class="btn" id="go">S'entraîner sur ce module</button>
        <button class="btn sec" id="fl">Flashcards du module</button>
      </div>`;
    root.querySelector('#back').onclick = ()=>App.go('cours');
    root.querySelector('#go').onclick = ()=>App.go('module',{mod:n});
    root.querySelector('#fl').onclick = ()=>App.go('flash',{mod:n});
    const pv = root.querySelector('#prev'), nx = root.querySelector('#next');
    if(pv) pv.onclick=()=>showModule(root,n-1);
    if(nx) nx.onclick=()=>showModule(root,n+1);
    const auto = root.querySelector('#auto');
    if (auto){
      auto.innerHTML = m.flash.map((f,i)=>`
        <div class="card" style="margin-bottom:8px">
          <div class="row"><b style="flex:1">${f.n}. ${MD.inline(f.q)}</b>
            <button class="btn gho" data-r="${i}">Réponse</button></div>
          <div id="r${i}" style="display:none" class="exp">${MD.inline(f.a)}</div>
        </div>`).join('');
      auto.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{
        const d = auto.querySelector('#r'+b.dataset.r);
        d.style.display = d.style.display==='none' ? 'block' : 'none';
      });
    }
  }

  /* ================= flashcards ================= */
  App.register('flash', function(root, p){
    const mod = p.mod || 0;
    root.innerHTML = `
      <h1>Flashcards</h1>
      <p class="sub">Deux jeux issus des fiches : le texte à trous sur les notions surlignées, et les questions d'auto-test. Répétition espacée (Leitner, 5 boîtes).</p>
      <div class="row" style="margin-bottom:14px">
        <select class="sel2" id="mod">
          <option value="0">Tous les modules</option>
          ${DATA.modules.map(m=>`<option value="${m.n}" ${m.n===mod?'selected':''}>Module ${m.n} — ${E(m.title)}</option>`).join('')}
        </select>
        <select class="sel2" id="kind">
          <option value="cloze">Texte à trous</option>
          <option value="auto">Auto-test (question ouverte)</option>
        </select>
        <button class="btn" id="go">Commencer</button>
      </div>
      <div id="zone"></div>`;
    root.querySelector('#go').onclick = ()=>{
      const m = +root.querySelector('#mod').value, k = root.querySelector('#kind').value;
      k==='cloze' ? runCloze(root.querySelector('#zone'), m) : runAuto(root.querySelector('#zone'), m);
    };
  });

  function boxOf(key){ return Store.s.cloze[key] || 1; }
  function setBox(key, b){ Store.s.cloze[key] = Math.max(1, Math.min(5, b)); Store.save(); }

  function runCloze(zone, mod){
    let list = DATA.cloze.filter(c=>!mod || c.mod===mod);
    if(!list.length){ zone.innerHTML='<p class="muted">Pas de carte pour ce module.</p>'; return; }
    list = list.map(c=>({c, k:c.mod+'|'+c.answer}))
               .sort((a,b)=>(boxOf(a.k)-boxOf(b.k)) || Math.random()-0.5)
               .slice(0,30).map(x=>x.c);
    let i=0, ok=0;
    function draw(){
      if(i>=list.length){
        zone.innerHTML = `<div class="card"><h4>Série terminée</h4><p>${ok} / ${list.length} de mémoire.</p>
          <div class="row" style="margin-top:12px"><button class="btn" id="ag">Nouvelle série</button></div></div>`;
        zone.querySelector('#ag').onclick=()=>runCloze(zone, mod); return;
      }
      const c = list[i], key = c.mod+'|'+c.answer;
      zone.innerHTML = `
        <div class="row"><span class="chip">${i+1} / ${list.length}</span><span class="chip">Module ${c.mod}</span>
          <span class="chip">boîte ${boxOf(key)}/5</span><div class="sp"></div><span class="muted">${ok} de mémoire</span></div>
        <div class="card flash" style="margin-top:12px"><div>${MD.inline(c.text)}</div></div>
        <div class="row" style="margin-top:12px">
          <input type="text" id="rep" placeholder="ta réponse" style="flex:1;min-width:220px">
          <button class="btn" id="v">Vérifier</button>
          <button class="btn gho" id="sk">Je ne sais pas</button>
        </div>
        <div id="fb"></div>`;
      const inp = zone.querySelector('#rep'); inp.focus();
      const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9/.: -]/g,'').trim();
      function reveal(good){
        zone.querySelector('#fb').innerHTML = `<div class="exp"><b>${good?'Juste.':'Réponse : '+E(c.answer)}</b><br>${MD.inline(c.full)}</div>
          <div class="row" style="margin-top:10px"><button class="btn" id="nx">Suivante</button></div>`;
        setBox(key, good?boxOf(key)+1:1);
        Store.addXp(good?3:1); App.refreshXp();
        if(good) ok++;
        zone.querySelector('#nx').onclick=()=>{ i++; draw(); };
        zone.querySelector('#nx').focus();
      }
      zone.querySelector('#v').onclick = ()=>{
        const a = norm(inp.value), b = norm(c.answer);
        reveal(a.length>1 && (a===b || b.includes(a) && a.length>=b.length*0.7 || a.includes(b)));
      };
      zone.querySelector('#sk').onclick = ()=>reveal(false);
      inp.onkeydown = e=>{ if(e.key==='Enter') zone.querySelector('#v').click(); };
    }
    draw();
  }

  function runAuto(zone, mod){
    let list = [];
    DATA.modules.filter(m=>!mod||m.n===mod).forEach(m=>(m.flash||[]).forEach(f=>list.push({...f, mod:m.n})));
    if(!list.length){ zone.innerHTML='<p class="muted">Pas de carte.</p>'; return; }
    list = App.shuffle(list).slice(0,20);
    let i=0;
    function draw(){
      if(i>=list.length){ zone.innerHTML='<div class="card"><h4>Terminé</h4><p>Série passée en entier.</p></div>'; return; }
      const c = list[i];
      zone.innerHTML = `
        <div class="row"><span class="chip">${i+1} / ${list.length}</span><span class="chip">Module ${c.mod}</span></div>
        <div class="card flash" style="margin-top:12px"><div>${MD.inline(c.q)}</div></div>
        <div class="row" style="margin-top:12px"><button class="btn" id="sh">Afficher la réponse</button></div>
        <div id="fb"></div>`;
      zone.querySelector('#sh').onclick = ()=>{
        zone.querySelector('#fb').innerHTML = `<div class="exp">${MD.inline(c.a)}</div>
          <div class="row" style="margin-top:10px">
            <button class="btn sec" id="ko">Pas su</button><button class="btn" id="ok">Su</button></div>`;
        zone.querySelector('#ok').onclick=()=>{ Store.addXp(3); App.refreshXp(); i++; draw(); };
        zone.querySelector('#ko').onclick=()=>{ Store.addXp(1); App.refreshXp(); list.push(c); i++; draw(); };
      };
    }
    draw();
  }
})();
