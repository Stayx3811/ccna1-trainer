(function(){
  const E = App.esc;

  App.register('labs', function(root, p){
    if (p.id){
      const a = DATA.labs.find(x=>x.id===p.id);
      if (a) return showLab(root, a);
    }
    const byMod = {};
    DATA.labs.forEach(l=>{ (byMod[l.mod] = byMod[l.mod]||[]).push(l); });
    const doneCount = a => a.steps.filter((s,i)=>Store.s.labs[a.id+'|'+i]).length;
    root.innerHTML = `
      <h1>Labs guidés</h1>
      <p class="sub">${DATA.labs.length} exercices à faire dans Packet Tracer, GNS3 ou sur du matériel réel, sous forme de check-lists. Les commandes attendues sont masquées : révèle-les seulement si tu bloques.</p>
      ${Object.keys(byMod).sort((a,b)=>a-b).map(m=>`
        <h2>Module ${m} — ${E(App.modTitle(m))}</h2>
        <div class="grid g2">${byMod[m].map(a=>{
          const dn = doneCount(a), pc = a.steps.length? Math.round(dn/a.steps.length*100):0;
          return `<div class="card clk" data-id="${E(a.id)}">
            <div class="row"><h4>${E(a.id)}</h4><div class="sp"></div><span class="chip">${E(a.kind)}</span></div>
            <p>${E(a.title)}</p>
            <div class="bar" style="margin-top:10px"><i style="width:${pc}%"></i></div>
            <p class="muted" style="margin-top:6px">${dn} / ${a.steps.length} étapes · ${a.steps.reduce((s,x)=>s+x.cmds.length,0)} commandes</p>
          </div>`;
        }).join('')}</div>`).join('')}`;
    root.querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>App.go('labs',{id:el.dataset.id}));
  });

  function showLab(root, a){
    root.innerHTML = `
      <div class="row"><button class="btn gho" id="back">Retour</button></div>
      <h1 style="margin-top:14px">${E(a.id)} — ${E(a.title)}</h1>
      <p class="sub">${E(a.kind)} · module ${a.mod} — ${E(App.modTitle(a.mod))}</p>
      ${a.obj && a.obj.length?`<div class="callout info"><div class="ct">Objectifs</div><ul>${a.obj.map(o=>'<li>'+E(o)+'</li>').join('')}</ul></div>`:''}
      <h2>Étapes</h2>
      <div id="steps"></div>
      <div class="row" style="margin-top:16px">
        <button class="btn sec" id="all">Tout révéler</button>
        <button class="btn gho" id="clr">Décocher tout</button>
        <button class="btn" id="term">Ouvrir le terminal</button>
      </div>`;
    root.querySelector('#back').onclick = ()=>App.go('labs');
    root.querySelector('#term').onclick = ()=>App.go('term');
    const box = root.querySelector('#steps');
    function draw(){
      box.innerHTML = a.steps.map((s,i)=>{
        const k = a.id+'|'+i, dn = !!Store.s.labs[k];
        return `<div class="card" style="margin-bottom:8px">
          <div class="task ${dn?'done':''}" data-t="${i}" style="cursor:pointer;border:0">
            <span class="bx"></span><span>${E(s.t)}</span>
          </div>
          ${s.cmds.length?`<div style="margin-top:8px">
            <button class="btn gho" data-c="${i}">Voir les ${s.cmds.length} commandes</button>
            <pre id="c${i}" style="display:none;margin-top:8px">${s.cmds.map(E).join('\n')}</pre>
          </div>`:''}
        </div>`;
      }).join('');
      box.querySelectorAll('[data-t]').forEach(el=>el.onclick=()=>{
        const k = a.id+'|'+el.dataset.t;
        if (Store.s.labs[k]) delete Store.s.labs[k]; else { Store.s.labs[k]=true; Store.addXp(2); }
        Store.save(); App.refreshXp(); draw();
      });
      box.querySelectorAll('[data-c]').forEach(el=>el.onclick=()=>{
        const pre = box.querySelector('#c'+el.dataset.c);
        pre.style.display = pre.style.display==='none'?'block':'none';
      });
    }
    draw();
    root.querySelector('#all').onclick = ()=>box.querySelectorAll('pre').forEach(p=>p.style.display='block');
    root.querySelector('#clr').onclick = ()=>{ a.steps.forEach((s,i)=>delete Store.s.labs[a.id+'|'+i]); Store.save(); draw(); };
  }

  /* ================= commandes IOS ================= */
  App.register('cmd', function(root){
    const rows = [];
    DATA.cli.forEach(s=>s.rows.forEach(r=>rows.push({...r, sec:s.title})));
    root.innerHTML = `
      <h1>Commandes IOS</h1>
      <p class="sub">${rows.length} commandes, à consulter ou à réviser en se faisant interroger.</p>
      <div class="row" style="margin-bottom:14px">
        <button class="btn sec" id="tA">Consulter</button>
        <button class="btn gho" id="tB">Se faire interroger</button>
      </div>
      <div id="z"></div>`;
    const z = root.querySelector('#z');
    function consult(){
      z.innerHTML = `
        <input type="text" id="f" placeholder="filtrer : vlan, ssh, show, no shutdown…" style="width:100%;font-family:var(--sans);margin-bottom:12px">
        <div id="r"></div>`;
      const r = z.querySelector('#r');
      const draw = f=>{
        r.innerHTML = DATA.cli.map(s=>{
          const rs = s.rows.filter(x=>!f || (x.cmd+' '+x.desc+' '+x.mode).toLowerCase().includes(f.toLowerCase()));
          if(!rs.length) return '';
          return `<h3>${s.n}. ${E(s.title)}</h3>
            <table><thead><tr><th style="width:38%">Commande</th><th style="width:130px">Mode</th><th>À quoi ça sert</th></tr></thead>
            <tbody>${rs.map(x=>`<tr><td><code>${E(x.cmd)}</code></td><td><code>${E(x.mode)}</code></td><td>${E(x.desc)}</td></tr>`).join('')}</tbody></table>`;
        }).join('') || '<p class="muted">Rien trouvé.</p>';
      };
      draw('');
      z.querySelector('#f').oninput = e=>draw(e.target.value);
    }
    function quiz(){
      let n=0, ok=0, cur=null;
      const pool = rows.filter(r=>r.cmd.length<48 && r.desc.length>12);
      function next(){
        const kind = Math.random()<0.55 ? 'cmd' : 'desc';
        const q = pool[Math.floor(Math.random()*pool.length)];
        const others = App.shuffle(pool.filter(x=>x!==q)).slice(0,3);
        const opts = App.shuffle([q, ...others]);
        cur = {q, opts, kind};
        z.innerHTML = `
          <div class="row"><span class="chip">${ok} / ${n}</span><span class="chip">${E(q.sec)}</span></div>
          <div class="card" style="margin-top:12px"><div style="font-size:16.5px">
            ${kind==='cmd' ? 'Quelle commande fait ceci : <b>'+E(q.desc)+'</b>' + (q.mode?' <span class="muted">(mode '+E(q.mode)+')</span>':'')
                            : 'Que fait la commande <code>'+E(q.cmd)+'</code> ?'}
          </div></div>
          <div style="margin-top:12px">${opts.map((o,i)=>`<button class="opt" data-i="${i}"><span class="k">${'abcd'[i]}</span><span>${kind==='cmd'?'<code>'+E(o.cmd)+'</code>':E(o.desc)}</span></button>`).join('')}</div>
          <div id="fb"></div>`;
        z.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{
          const good = cur.opts[+b.dataset.i]===cur.q;
          n++; if(good) ok++;
          Store.drill('cmd', good); App.refreshXp();
          z.querySelectorAll('.opt').forEach((el,i)=>{
            if (cur.opts[i]===cur.q) el.classList.add('ok');
            else if (el===b) el.classList.add('ko');
          });
          z.querySelector('#fb').innerHTML = `<div class="exp"><b>${good?'Juste.':'Faux.'}</b> <code>${E(cur.q.cmd)}</code> — ${E(cur.q.desc)}${cur.q.mode?' · mode <code>'+E(cur.q.mode)+'</code>':''}</div>
            <div class="row" style="margin-top:10px"><button class="btn" id="nx">Suivant</button></div>`;
          z.querySelector('#nx').onclick = next;
          z.querySelector('#nx').focus();
        });
      }
      next();
    }
    root.querySelector('#tA').onclick = ()=>{ root.querySelector('#tA').className='btn sec'; root.querySelector('#tB').className='btn gho'; consult(); };
    root.querySelector('#tB').onclick = ()=>{ root.querySelector('#tB').className='btn sec'; root.querySelector('#tA').className='btn gho'; quiz(); };
    consult();
  });
})();
