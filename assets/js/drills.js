(function(){
  const E = App.esc;
  const R = n => Math.floor(Math.random()*n);
  const ipToInt = ip => ip.split('.').reduce((a,o)=>a*256+(+o),0);
  const intToIp = n => [Math.floor(n/16777216)%256, Math.floor(n/65536)%256, Math.floor(n/256)%256, n%256].join('.');
  const maskOf = p => p===0?0:(Math.pow(2,32)-Math.pow(2,32-p));
  const maskStr = p => intToIp(maskOf(p));
  const netOf = (ip,p) => Math.floor(ipToInt(ip)/Math.pow(2,32-p))*Math.pow(2,32-p);
  const norm = s => (s||'').toString().trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s]/g,'');

  function blockExplain(ip, p){
    const oct = Math.floor((p-1)/8);           // octet significatif 0..3
    const mo = [0,0,0,0]; const m = maskOf(p);
    const mos = maskStr(p).split('.').map(Number);
    const bloc = 256 - mos[oct];
    const val = ip.split('.').map(Number)[oct];
    const mult = Math.floor(val/bloc)*bloc;
    return `Masque ${maskStr(p)} : l'octet significatif est le n°${oct+1}, le bloc vaut 256 − ${mos[oct]} = <b>${bloc}</b>. Le multiple de ${bloc} immédiatement sous ${val} est <b>${mult}</b>.`;
  }

  /* ---------------- générateurs sous-réseaux ---------------- */
  function genSubnet(level){
    const kinds = level==='facile' ? ['hosts','maskcidr','cidrmask']
                : level==='moyen'  ? ['net','hosts','maskcidr','cidrmask','need']
                :                    ['net','need','nth','vlsm','range'];
    const k = kinds[R(kinds.length)];
    if (k==='hosts'){
      const p = 24 + R(7); // /24../30
      return {q:`Combien d'adresses d'hôtes <b>utilisables</b> dans un ${'/'+p} ?`,
        a:[String(Math.pow(2,32-p)-2)],
        exp:`${32-p} bits d'hôte : 2^${32-p} − 2 = <b>${Math.pow(2,32-p)-2}</b>. Le −2 retire l'adresse réseau et l'adresse de diffusion.`};
    }
    if (k==='maskcidr'){
      const p = 8+R(23);
      return {q:`Quel est le masque décimal pointé du préfixe <b>/${p}</b> ?`, a:[maskStr(p)],
        exp:`${p} bits à 1 consécutifs donnent <b>${maskStr(p)}</b>.`};
    }
    if (k==='cidrmask'){
      const p = 8+R(23);
      return {q:`Quelle est la notation CIDR du masque <b>${maskStr(p)}</b> ?`, a:['/'+p, String(p)],
        exp:`${maskStr(p)} contient ${p} bits à 1 : <b>/${p}</b>.`};
    }
    if (k==='need'){
      const need = [2,5,10,12,25,28,30,50,60,100,126,200,300,500,1000][R(15)];
      let bits = 1; while (Math.pow(2,bits)-2 < need) bits++;
      const p = 32-bits;
      return {q:`Quel est le plus petit masque (en CIDR) permettant d'adresser <b>${need} hôtes</b> ?`, a:['/'+p, String(p)],
        exp:`2^${bits-1} − 2 = ${Math.pow(2,bits-1)-2} est insuffisant, 2^${bits} − 2 = ${Math.pow(2,bits)-2} suffit : il faut ${bits} bits d'hôte, donc <b>/${p}</b> (${maskStr(p)}).`};
    }
    const base = [[10,R(256),R(256)],[172,16+R(16),R(256)],[192,168,R(256)]][R(3)];
    if (k==='net' || k==='range'){
      const p = [25,26,27,28,29,30,22,21,20][R(9)];
      const ip = base.concat([1+R(254)]).join('.');
      const n = netOf(ip,p), b = n + Math.pow(2,32-p) - 1;
      if (k==='net') return {q:`À quel sous-réseau appartient l'hôte <b>${ip}/${p}</b> ? Donne l'adresse réseau.`, a:[intToIp(n), intToIp(n)+'/'+p],
        exp:`${blockExplain(ip,p)} Réseau : <b>${intToIp(n)}/${p}</b>, diffusion <b>${intToIp(b)}</b>, hôtes ${intToIp(n+1)} à ${intToIp(b-1)}.`};
      return {q:`Pour <b>${ip}/${p}</b>, donne l'adresse de <b>diffusion</b>.`, a:[intToIp(b)],
        exp:`${blockExplain(ip,p)} Réseau ${intToIp(n)}, donc diffusion <b>${intToIp(b)}</b> (dernière adresse du bloc).`};
    }
    if (k==='nth'){
      const p0 = [24,16,8][R(3)];
      const add = p0===24?[25,26,27,28][R(4)] : p0===16?[18,20,22][R(3)] : [10,12,14][R(3)];
      const net0 = p0===24?base.concat([0]).join('.') : p0===16?[base[0],base[1],0,0].join('.') : [base[0],0,0,0].join('.');
      const count = Math.pow(2, add-p0);
      const nth = 2 + R(Math.min(count,6)-1);
      const step = Math.pow(2, 32-add);
      const val = netOf(net0,p0) + (nth-1)*step;
      return {q:`Tu découpes <b>${net0}/${p0}</b> en sous-réseaux <b>/${add}</b>. Quelle est l'adresse réseau du <b>${nth}<sup>e</sup></b> sous-réseau ?`,
        a:[intToIp(val), intToIp(val)+'/'+add],
        exp:`${add-p0} bits empruntés : ${count} sous-réseaux qui avancent de ${step} en ${step}. Le ${nth}e est <b>${intToIp(val)}/${add}</b> (diffusion ${intToIp(val+step-1)}).`};
    }
    // vlsm : premier bloc d'un plan
    const segs = [[60,'LAN A'],[28,'LAN B'],[12,'LAN C'],[5,'LAN D'],[2,'WAN 1']];
    const netv = base.concat([0]).join('.');
    let cur = netToInt(netv);
    const rows = segs.map(([h,n])=>{
      let bits=1; while(Math.pow(2,bits)-2<h) bits++;
      const p = 32-bits, start = cur; cur += Math.pow(2,bits);
      return {n, h, p, net:intToIp(start), bc:intToIp(start+Math.pow(2,bits)-1)};
    });
    const idx = R(rows.length);
    return {q:`Plan VLSM sur <b>${netv}/24</b>, attribué du plus grand au plus petit : ${segs.map(s=>s[1]+' ('+s[0]+')').join(', ')}.<br>Donne l'adresse réseau et le CIDR du <b>${rows[idx].n}</b>.`,
      a:[rows[idx].net+'/'+rows[idx].p, rows[idx].net],
      exp:`Ordre décroissant obligatoire. ${rows.map(r=>`${r.n} (${r.h} hôtes) → <b>${r.net}/${r.p}</b>, diffusion ${r.bc}`).join('<br>')}`};
    function netToInt(s){ return ipToInt(s); }
  }

  /* ---------------- générateurs IPv6 ---------------- */
  function expand6(a){
    let [l,r] = a.split('::');
    let L = l? l.split(':'):[], Rr = (r!==undefined && r!=='')? r.split(':'):[];
    if (a.indexOf('::')<0){ L = a.split(':'); Rr = []; }
    const fill = 8 - L.length - Rr.length;
    const all = L.concat(Array(Math.max(0,fill)).fill('0'), Rr);
    return all.map(g=>g.padStart(4,'0')).join(':').toLowerCase();
  }
  function compress6(a){
    let g = expand6(a).split(':').map(x=>x.replace(/^0+(?=.)/,''));
    let best={i:-1,len:0}, i=0;
    while(i<8){ if(g[i]==='0'){ let j=i; while(j<8&&g[j]==='0') j++; if(j-i>best.len) best={i,len:j-i}; i=j; } else i++; }
    if (best.len>1){
      const head=g.slice(0,best.i).join(':'), tail=g.slice(best.i+best.len).join(':');
      return (head+'::'+tail).replace(/:::/,'::');
    }
    return g.join(':');
  }
  function randHex(n){ let s=''; for(let i=0;i<n;i++) s+='0123456789abcdef'[R(16)]; return s; }
  function genV6(level){
    const kinds = level==='facile'?['type','prefixe']:level==='moyen'?['type','compress','prefixe']:['compress','expand','eui64','subnets','type'];
    const k = kinds[R(kinds.length)];
    if (k==='type'){
      const set = [
        ['fe80::'+randHex(4)+':'+randHex(4), 'link-local'],
        ['2001:db8:'+randHex(4)+'::'+randHex(3), 'monodiffusion globale'],
        ['fd'+randHex(2)+':'+randHex(4)+'::1', 'locale unique'],
        ['ff02::1', 'multidiffusion tous les nœuds'],
        ['ff02::2', 'multidiffusion tous les routeurs'],
        ['ff02::1:ff'+randHex(2)+':'+randHex(4), 'multidiffusion de nœud sollicité'],
        ['::1', 'bouclage']
      ][R(7)];
      return {q:`Quel type d'adresse IPv6 est <code>${set[0].toUpperCase()}</code> ?`, a:[set[1]], loose:true,
        exp:`<b>${set[1]}</b>. Repères : FE80::/10 link-local, FC00::/7 locale unique (ULA), 2000::/3 monodiffusion globale, FF00::/8 multidiffusion, FF02::1 tous les nœuds, FF02::2 tous les routeurs, FF02::1:FFxx:xxxx nœud sollicité, ::1 bouclage.`};
    }
    if (k==='prefixe'){
      const set=[['FE80::/10','link-local'],['FC00::/7','locale unique (ULA)'],['FF00::/8','multidiffusion'],['2000::/3','monodiffusion globale']][R(4)];
      return {q:`Quel préfixe IPv6 correspond à « ${set[1]} » ?`, a:[set[0], set[0].toLowerCase()], loose:true,
        exp:`<b>${set[0]}</b> — ${set[1]}.`};
    }
    if (k==='compress'){
      const full = ['2001:0db8:0000:0000:0000:'+randHex(4)+':0000:'+randHex(4),
                    'fe80:0000:0000:0000:0'+randHex(3)+':0'+randHex(3)+':'+randHex(4)+':00'+randHex(2),
                    '2002:0'+randHex(3)+':0010:c400:0000:0000:0000:0'+randHex(3)][R(3)];
      return {q:`Donne le format <b>compressé</b> de <code>${full.toUpperCase()}</code>`, a:[compress6(full)], hex:true,
        exp:`Règle 1 : supprimer les zéros de tête de chaque groupe. Règle 2 : remplacer la plus longue suite de groupes nuls par <code>::</code>, une seule fois. Résultat : <b>${compress6(full)}</b>`};
    }
    if (k==='expand'){
      const c = ['2001:db8::'+randHex(3), 'fe80::'+randHex(2)+':'+randHex(4), 'ff02::1:ff'+randHex(2)+':'+randHex(4)][R(3)];
      return {q:`Donne la forme <b>complète</b> (8 groupes de 4) de <code>${c.toUpperCase()}</code>`, a:[expand6(c)], hex:true,
        exp:`<b>${expand6(c)}</b> — le <code>::</code> représente les groupes nuls manquants, chaque groupe est complété à 4 chiffres.`};
    }
    if (k==='eui64'){
      const mac = [randHex(2),randHex(2),randHex(2),randHex(2),randHex(2),randHex(2)];
      const b = parseInt(mac[0],16) ^ 0x02;
      const id = [b.toString(16).padStart(2,'0')+mac[1], mac[2]+'ff', 'fe'+mac[3], mac[4]+mac[5]].join(':');
      return {q:`MAC <code>${mac.join(':').toUpperCase()}</code>. Donne l'ID d'interface obtenu par <b>EUI-64</b> (4 groupes).`, a:[id], hex:true,
        exp:`On coupe la MAC en deux, on insère <code>FFFE</code> au milieu, puis on inverse le <b>7e bit</b> du premier octet (${mac[0]} → ${b.toString(16).padStart(2,'0')}). Résultat : <b>${id}</b>.`};
    }
    const p1 = [48,32,56][R(3)], p2 = p1 + [4,8,16][R(3)];
    return {q:`Depuis un préfixe <b>/${p1}</b>, combien de sous-réseaux obtiens-tu en passant en <b>/${p2}</b> ?`,
      a:[String(Math.pow(2,p2-p1)), Math.pow(2,p2-p1).toLocaleString('fr-FR')],
      exp:`${p2-p1} bits empruntés : 2^${p2-p1} = <b>${Math.pow(2,p2-p1)}</b> sous-réseaux.`};
  }

  /* ---------------- vue drill générique ---------------- */
  function drillView(root, cfg){
    let level = 'moyen', n = 0, ok = 0, t0 = Date.now(), cur = null, chrono = 0, timer=null;
    function shell(){
      root.innerHTML = `
        <h1>${E(cfg.title)}</h1>
        <p class="sub">${cfg.sub}</p>
        <div class="row" style="margin-bottom:14px">
          ${['facile','moyen','difficile'].map(l=>`<button class="chip ${l===level?'on':''}" data-l="${l}">${l}</button>`).join('')}
          <div class="sp"></div>
          <span class="chip">${ok} / ${n}</span>
          <span class="chip">${App.icon('i-clock')} <b id="ch">0:00</b></span>
        </div>
        <div id="z"></div>`;
      root.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{ level=b.dataset.l; next(); });
      if(timer) clearInterval(timer);
      timer = setInterval(()=>{
        const el=document.getElementById('ch');
        if(!el){ clearInterval(timer); return; }
        el.textContent = App.fmtTime(Math.round((Date.now()-t0)/1000));
      },1000);
      window.__timers.push(timer);
    }
    function next(){
      cur = cfg.gen(level);
      shell();
      const z = root.querySelector('#z');
      z.innerHTML = `
        <div class="card"><div style="font-size:16.5px">${cur.q}</div></div>
        <div class="row" style="margin-top:12px">
          <input type="text" id="rep" placeholder="${cfg.ph||'ta réponse'}" style="flex:1;min-width:230px">
          <button class="btn" id="v">Valider</button>
          <button class="btn gho" id="sk">Voir la correction</button>
        </div>
        <div id="fb"></div>`;
      const inp = z.querySelector('#rep'); inp.focus();
      function done(good){
        n++; if(good) ok++;
        Store.drill(cfg.kind, good); App.refreshXp();
        z.querySelector('#fb').innerHTML = `<div class="exp"><b>${good?'Juste.':'Faux — réponse attendue : '+E(cur.a[0])}</b><br>${cur.exp}</div>
          <div class="row" style="margin-top:10px"><button class="btn" id="nx">Suivant</button></div>`;
        const b = z.querySelector('#nx'); b.onclick = next; b.focus();
      }
      z.querySelector('#v').onclick = ()=>{
        const v = norm(inp.value);
        if(!v) return;
        const good = cur.a.some(a=>{
          const na = norm(a);
          // Réponse libre : une partie du terme suffit, mais pas une seule lettre.
          if (cur.loose) return v.includes(na) || (v.length>=4 && na.startsWith(v)) || (v.length>=6 && na.includes(v));
          return v===na || v===na.replace('/','');
        });
        done(good);
      };
      z.querySelector('#sk').onclick = ()=>done(false);
      inp.onkeydown = e=>{ if(e.key==='Enter') z.querySelector('#v').click(); };
    }
    next();
  }

  App.register('subnet', function(root){
    drillView(root, {title:'Découpage de sous-réseaux', kind:'subnet',
      sub:'Générateur infini, chronométré. Un bon objectif : 20 calculs justes en moins de 10 minutes, sans calculatrice.',
      ph:'ex. 192.168.1.64 ou /26 ou 62', gen:genSubnet});
  });

  App.register('ipv6', function(root){
    drillView(root, {title:'IPv6 — compression, types, EUI-64', kind:'ipv6',
      sub:'Compression, expansion, identification de type et EUI-64. Le format attendu est celui du cours : minuscules, zéros de tête supprimés.',
      ph:'ex. 2001:db8::1 ou link-local', gen:genV6});
  });

  window.Drills = { genSubnet, genV6, norm };

  /* ---------------- tables à compléter ---------------- */
  App.register('tables', function(root, p){
    const games = [
      {k:'osi', t:'Modèle OSI complet', d:'Les 7 couches : numéro, PDU, couche TCP/IP et protocoles types.'},
      {k:'osi-pdu', t:'Couches et PDU', d:'Retrouve la PDU de chaque couche, dans le désordre.'},
      {k:'ports', t:'Ports et services', d:'Les 12 ports à connaître par cœur, avec leur protocole de transport.'},
      {k:'icmp', t:'Codes ICMP', d:'Codes ICMPv4 et ICMPv6 d\'inaccessibilité.'},
      {k:'dns', t:'Enregistrements DNS et DHCP', d:'A, AAAA, NS, MX, CNAME et les quatre messages DHCP.'},
      {k:'v6', t:'Préfixes IPv6', d:'Quel préfixe pour quel usage.'},
      {k:'prompts', t:'Invites IOS', d:'Reconnaître le mode à l\'invite affichée.'}
    ];
    if (!p.k){
      root.innerHTML = `<h1>Tables à compléter</h1>
        <p class="sub">Les tableaux de référence des fiches, à remplir de mémoire. Correction case par case.</p>
        <div class="grid g2">${games.map(g=>`<div class="card clk" data-k="${g.k}"><h4>${E(g.t)}</h4><p>${E(g.d)}</p></div>`).join('')}</div>`;
      root.querySelectorAll('[data-k]').forEach(el=>el.onclick=()=>App.go('tables',{k:el.dataset.k}));
      return;
    }
    const back = `<div class="row"><button class="btn gho" id="back">Retour</button></div>`;
    const g = games.find(x=>x.k===p.k);
    if (p.k==='osi')      return tblOsi(root, back, g);
    if (p.k==='osi-pdu')  return tblPairs(root, back, g, REF.osi.map(r=>({k:r.osi+' (couche '+r.n+')', v:r.pdu})));
    if (p.k==='ports')    return tblPorts(root, back, g);
    if (p.k==='icmp')     return tblPairs(root, back, g, REF.icmp4.map(r=>({k:'ICMPv4 code '+r.c, v:r.v})).concat(REF.icmp6.map(r=>({k:'ICMPv6 code '+r.c, v:r.v}))));
    if (p.k==='dns')      return tblPairs(root, back, g, REF.dns.map(r=>({k:'Enregistrement '+r.k, v:r.v})).concat(REF.dhcp.map(r=>({k:'DHCP '+r.k, v:r.v}))));
    if (p.k==='v6')       return tblPairs(root, back, g, REF.v6types.map(r=>({k:r.k, v:r.v})));
    if (p.k==='prompts')  return tblPairs(root, back, g, REF.prompts.map(r=>({k:r.k, v:r.v})));
  });

  function wire(root){ root.querySelector('#back').onclick = ()=>App.go('tables'); }

  function tblOsi(root, back, g){
    const rows = App.shuffle(REF.osi);
    const pdus = ['Données','Segment (TCP) / Datagramme (UDP)','Paquet','Trame','Bits'];
    const tcp = ['Application','Transport','Internet','Accès réseau'];
    const names = REF.osi.map(r=>r.osi);
    root.innerHTML = `${back}<h1 style="margin-top:14px">${E(g.t)}</h1><p class="sub">${E(g.d)}</p>
      <table><thead><tr><th style="width:56px">N°</th><th>Couche OSI</th><th>Couche TCP/IP</th><th>PDU</th></tr></thead>
      <tbody>${rows.map((r,i)=>`<tr>
        <td class="fill"><input data-r="${i}" data-f="n" placeholder="1-7" style="text-align:center"></td>
        <td class="fill"><select data-r="${i}" data-f="osi"><option value=""></option>${names.map(n=>`<option>${n}</option>`).join('')}</select></td>
        <td class="fill"><select data-r="${i}" data-f="tcpip"><option value=""></option>${tcp.map(n=>`<option>${n}</option>`).join('')}</select></td>
        <td class="fill"><select data-r="${i}" data-f="pdu"><option value=""></option>${pdus.map(n=>`<option>${n}</option>`).join('')}</select></td>
      </tr>`).join('')}</tbody></table>
      <div class="row" style="margin-top:12px"><button class="btn" id="v">Corriger</button><button class="btn sec" id="ag">Recommencer</button></div>
      <div id="fb"></div>
      <p class="muted" style="margin-top:10px">Les lignes sont mélangées : c'est le numéro qui fixe l'ordre, pas la position.</p>`;
    wire(root);
    root.querySelector('#ag').onclick = ()=>tblOsi(root, back, g);
    root.querySelector('#v').onclick = ()=>{
      let ok=0, tot=0;
      root.querySelectorAll('[data-r]').forEach(el=>{
        const r = rows[+el.dataset.r], f = el.dataset.f;
        const exp = String(r[f]).trim().toLowerCase();
        const got = String(el.value).trim().toLowerCase();
        tot++;
        const good = got===exp;
        if(good) ok++;
        el.parentElement.className = 'fill '+(good?'gd':'bd');
        if(!good) el.value = r[f];
      });
      Store.drill('osi', ok/tot>0.85); App.refreshXp();
      root.querySelector('#fb').innerHTML = `<div class="exp"><b>${ok} / ${tot} cases justes.</b> Les cases fausses ont été remplies avec la bonne valeur.<br>
        Mnémotechnique : <b>P</b>our <b>L</b>e <b>R</b>éseau <b>T</b>out <b>S</b>e <b>P</b>asse <b>A</b>utomatiquement · PDU de haut en bas : <b>D</b>es <b>S</b>erpents <b>P</b>assent <b>T</b>rès <b>B</b>as.</div>`;
    };
  }

  function tblPorts(root, back, g){
    const rows = App.shuffle(REF.ports);
    root.innerHTML = `${back}<h1 style="margin-top:14px">${E(g.t)}</h1><p class="sub">${E(g.d)}</p>
      <table><thead><tr><th>Service</th><th style="width:150px">Port</th><th style="width:150px">Transport</th></tr></thead>
      <tbody>${rows.map((r,i)=>`<tr><td>${E(r.s)} <span class="muted">— ${E(r.r)}</span></td>
        <td class="fill"><input data-r="${i}" data-f="p" placeholder="n°"></td>
        <td class="fill"><select data-r="${i}" data-f="t"><option value=""></option><option>TCP</option><option>UDP</option><option>UDP et TCP</option></select></td></tr>`).join('')}
      </tbody></table>
      <div class="row" style="margin-top:12px"><button class="btn" id="v">Corriger</button><button class="btn sec" id="ag">Recommencer</button></div><div id="fb"></div>`;
    wire(root);
    root.querySelector('#ag').onclick = ()=>tblPorts(root, back, g);
    root.querySelector('#v').onclick = ()=>{
      let ok=0, tot=0;
      root.querySelectorAll('[data-r]').forEach(el=>{
        const r = rows[+el.dataset.r], f = el.dataset.f;
        const exp = String(r[f]).toLowerCase().replace(/\s/g,'');
        const got = String(el.value).toLowerCase().replace(/\s/g,'');
        tot++; const good = got===exp; if(good) ok++;
        el.parentElement.className='fill '+(good?'gd':'bd');
        if(!good) el.value = r[f];
      });
      Store.drill('osi', ok/tot>0.85); App.refreshXp();
      root.querySelector('#fb').innerHTML = `<div class="exp"><b>${ok} / ${tot} cases justes.</b> Rappel des plages : 0-1023 réservés, 1024-49151 enregistrés, 49152-65535 dynamiques (port source du client).</div>`;
    };
  }

  function tblPairs(root, back, g, pairs){
    const rows = App.shuffle(pairs);
    const opts = App.shuffle(pairs.map(p=>p.v));
    root.innerHTML = `${back}<h1 style="margin-top:14px">${E(g.t)}</h1><p class="sub">${E(g.d)}</p>
      <table><thead><tr><th style="width:38%">Élément</th><th>Signification</th></tr></thead>
      <tbody>${rows.map((r,i)=>`<tr><td><code>${E(r.k)}</code></td>
        <td class="fill"><select data-r="${i}"><option value=""></option>${opts.map(o=>`<option>${E(o)}</option>`).join('')}</select></td></tr>`).join('')}
      </tbody></table>
      <div class="row" style="margin-top:12px"><button class="btn" id="v">Corriger</button><button class="btn sec" id="ag">Recommencer</button></div><div id="fb"></div>`;
    wire(root);
    root.querySelector('#ag').onclick = ()=>tblPairs(root, back, g, pairs);
    root.querySelector('#v').onclick = ()=>{
      let ok=0, tot=0;
      root.querySelectorAll('[data-r]').forEach(el=>{
        const r = rows[+el.dataset.r]; tot++;
        const good = el.value === r.v; if(good) ok++;
        el.parentElement.className='fill '+(good?'gd':'bd');
        if(!good) el.value = r.v;
      });
      Store.drill('osi', ok/tot>0.85); App.refreshXp();
      root.querySelector('#fb').innerHTML = `<div class="exp"><b>${ok} / ${tot} justes.</b></div>`;
    };
  }
})();
