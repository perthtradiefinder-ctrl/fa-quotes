import {writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {content} from './control.mjs';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function dashboard(db,home,key,rows){
  const date=new Date();
  const attempts=db.prepare('SELECT count(*) AS n FROM reservations WHERE day=?').get(date.toISOString().slice(0,10)).n;
  const issues=db.prepare("SELECT id,stamp,snapshot FROM history WHERE state='blocked' ORDER BY rowid DESC LIMIT 10").all();
  const cards=rows.map(r=>{
    const e=JSON.parse(r.evidence||'{}');
    const choice=db.prepare('SELECT choice FROM decisions WHERE snapshot=? AND id=?').get(key,r.id)?.choice;
    let detail=e.events?.map(v=>v.stage+(v.passed?' '+v.passed:'')+(v.ok===false?' failed':'')).join(' / ')||e.reason||'';
    let review='';
    if(r.state==='review'&&e.digest){
      try{
        const diff=content(home,e);
        detail='Source · '+e.source+' / applies cleanly / pending human review';
        if(choice)detail='Source · '+e.source+' / decision recorded';
        review='<pre>'+esc(diff)+'</pre>'+(choice?'':'<p>Record one decision locally. Neither command executes the patch.</p>'+
          ['accept-for-testing','reject'].map(c=>'<code>node engineering/worker.mjs --decide '+esc(r.id)+' '+esc(e.digest)+' '+c+'</code>').join(''));
      }catch{detail='File missing or changed. Review blocked.'}
    }
    return '<article><strong>'+esc(r.id)+'</strong> <b>'+esc(choice||r.state)+'</b><p>'+esc(detail)+'</p>'+review+'</article>';
  }).join('');
  const html=`<!doctype html><html lang="en"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>The Quote Guy · Engineering</title><style>
body{max-width:850px;margin:auto;padding:24px;background:#f5f6f7;color:#152638;font:16px/1.55 system-ui}
header{border-top:6px solid #fb721e}h1{font-size:32px;margin-bottom:0}article,section{padding:18px;background:white;border-radius:10px;margin:14px 0}
section{background:#152638;color:white}b{color:#9a3d00;float:right}p{color:#496074;font-size:14px}pre,code{background:#eff2f4;padding:12px;display:block;overflow:auto;font-size:13px;margin:10px 0}code{overflow-wrap:anywhere}
</style><header><h1>The Quote Guy</h1>Engineering review · ${key.slice(0,10)}<p>${date.toLocaleString('en-AU',{timeZone:'Australia/Perth'})} Perth · local snapshot</p></header>
<section>Paid calls disabled &nbsp; / &nbsp; A$0 authorised &nbsp; / &nbsp; ${attempts} of 3 local requests today (UTC)</section>
${cards}<h2>Recent blocked jobs</h2>${issues.map(i=>'<p>'+esc(i.stamp)+' UTC · '+esc(i.id)+' · '+esc(i.snapshot.slice(0,10))+'</p>').join('')||'None recorded'}
<p>Local review only. No merge, deploy or customer send.</p></html>`;
  const tmp=join(home,'dashboard-'+process.pid+'.tmp');
  writeFileSync(tmp,html,{mode:0o600});
  renameSync(tmp,join(home,'dashboard.html'));
}
