// A disposable PostgreSQL cluster with only a private Unix socket. Never uses a project DSN.
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const base='/usr/lib/postgresql';
const pg=existsSync(base)&&readdirSync(base).sort((a,b)=>Number(b)-Number(a))
 .map(n=>join(base,n,'bin')).find(d=>existsSync(join(d,'initdb')));
if(!pg||process.getuid?.()===0){
 console.log('SKIP isolated database checks (non-root PostgreSQL installation needed)');
}else{
 const root=mkdtempSync(join(tmpdir(),'smv-db-')),data=join(root,'data');
 const run=(tool,args,input)=>execFileSync(join(pg,tool),args,{env:{PATH:process.env.PATH,LC_ALL:'C'},input,encoding:'utf8',timeout:30000});
 const sql=file=>readFileSync(new URL(file,import.meta.url),'utf8');
 let started=false;
 try{
   run('initdb',['-D',data,'-U','postgres','-E','UTF8','-A','trust','--no-sync']);
   run('pg_ctl',['-D',data,'-l',join(root,'db.log'),'-o',"-F -c listen_addresses='' -k "+root,'-w','start']);
   started=true;
   run('psql',['-X','-h',root,'-U','postgres','-d','postgres','-q','-v','ON_ERROR_STOP=1','-f','-'],
     [sql('vendor-fixture.sql'),sql('../supabase/vendor-alerts/schema.sql'),sql('../supabase/vendor-alerts/razorpay.sql'),sql('../supabase/vendor-alerts/message-limits.sql'),sql('../supabase/vendor-alerts/quick-start.sql'),sql('vendor-checks.sql')].join('\n'));
   console.log('PASS PostgreSQL contact reset, queue ticket, access grants, settlement, renewal, expired checkout and late payment review');
 }finally{
   if(started)run('pg_ctl',['-D',data,'-m','immediate','-w','stop']);
   rmSync(root,{recursive:true,force:true});
 }
}
