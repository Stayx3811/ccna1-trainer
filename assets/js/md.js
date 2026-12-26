/* Mini rendu Markdown : suffisant pour les fiches de cours */
window.MD = (function () {
  function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  function inline(s){
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/==([^=]+)==/g, '<mark>$1</mark>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    s = s.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2');
    s = s.replace(/\[\[([^\]]+)\]\]/g, '$1');
    s = s.replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>');
    return s;
  }
  function render(md){
    if(!md) return '';
    const L = md.split('\n'); let out=[], i=0;
    while(i<L.length){
      let l = L[i];
      if(/^```/.test(l)){
        let buf=[]; i++;
        while(i<L.length && !/^```/.test(L[i])){ buf.push(L[i]); i++; }
        i++; out.push('<pre><code>'+esc(buf.join('\n'))+'</code></pre>'); continue;
      }
      if(/^\s*\|/.test(l)){
        let rows=[];
        while(i<L.length && /^\s*\|/.test(L[i])){ rows.push(L[i]); i++; }
        out.push(table(rows)); continue;
      }
      if(/^#{1,6}\s/.test(l)){
        const n=l.match(/^#+/)[0].length;
        out.push('<h'+Math.min(n+1,5)+'>'+inline(l.replace(/^#+\s*/,''))+'</h'+Math.min(n+1,5)+'>'); i++; continue;
      }
      if(/^\s*[-*]\s/.test(l)){
        let items=[];
        while(i<L.length && /^\s*[-*]\s/.test(L[i])){ items.push('<li>'+inline(L[i].replace(/^\s*[-*]\s/,''))+'</li>'); i++; }
        out.push('<ul>'+items.join('')+'</ul>'); continue;
      }
      if(/^\s*$/.test(l)){ i++; continue; }
      let para=[];
      while(i<L.length && !/^\s*$/.test(L[i]) && !/^\s*\|/.test(L[i]) && !/^#{1,6}\s/.test(L[i]) && !/^```/.test(L[i]) && !/^\s*[-*]\s/.test(L[i])){ para.push(L[i]); i++; }
      out.push('<p>'+inline(para.join(' '))+'</p>');
    }
    return out.join('');
  }
  function cells(r){ return r.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(c=>c.trim()); }
  function table(rows){
    rows = rows.filter(r=>!/^\s*\|[\s:\-|]+\|\s*$/.test(r));
    if(!rows.length) return '';
    const head = cells(rows[0]);
    let h = '<table><thead><tr>'+head.map(c=>'<th>'+inline(c)+'</th>').join('')+'</tr></thead><tbody>';
    for(let k=1;k<rows.length;k++){
      h += '<tr>'+cells(rows[k]).map(c=>'<td>'+inline(c)+'</td>').join('')+'</tr>';
    }
    return h+'</tbody></table>';
  }
  return { render, inline, esc };
})();
