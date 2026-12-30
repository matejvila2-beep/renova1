const assert=require("node:assert/strict"),{randomUUID}=require("node:crypto"),{execFileSync}=require("node:child_process");
const {createClient}=require("@supabase/supabase-js"),{chromium,expect}=require("@playwright/test");
const api=new URL(process.env.API_URL),app=new URL(process.env.APP_URL);
for(const origin of [api,app])assert.equal(origin.hostname,"127.0.0.1");
const auth={persistSession:false,autoRefreshToken:false},ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,{auth});
const sql=s=>execFileSync("python",[process.env.PLAN_SQL_PY],{input:s}).toString().trim();
const ok=(r,l)=>{assert.ok(!r.error,l+": "+(r.error?.message||""));return r.data};
const denied=(r,l)=>assert.ok(r.error,l);
const actor=async(label,role)=>{const email=randomUUID()+"@renova.invalid",password=randomUUID();const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:label,...(role==="contractor"?{company_name:label,services:["Keramika"],service_areas:["Osijek"]}:{})}}),"synthetic account");const db=createClient(api.href,process.env.ANON_KEY,{auth});ok(await db.auth.signInWithPassword({email,password}),"login");return{id:user.id,db,email,password}};
const line=(name,category,total)=>({name,category,quantity:1,unit:"kom",unit_price_eur:total,vat_rate_percent:25,price_includes_vat:true,line_total_eur:total});
const externalLine=(name,amount,vat_mode="gross",vat_rate=null,material="included")=>({name,unit:"kom",quantity:1,scope:name+" u kupaonici",material,amount,vat_mode,vat_rate});
(async()=>{
 const c=await actor("Premium QA klijent","client"),f=await actor("Free QA klijent","client"),a=await actor("Ekipa A","contractor"),b=await actor("Ekipa B","contractor");
 const project=ok(await c.db.from("projects").insert({client_id:c.id,title:"Sintetička kupaonica Osijek",property_type:"Kupaonica",city:"Osijek",area_m2:5.5,status:"open"}).select("id").single(),"owner creates project");
 const pid=project.id;
 sql("insert into public.project_members(project_id,user_id,member_role) values('"+pid+"','"+a.id+"','contractor'),('"+pid+"','"+b.id+"','contractor')");
 const qa=[line("Demontaža, instalacije i keramika","radovi",4500),line("Hidroizolacija","radovi",325),line("Odvoz šute","prijevoz",175)],qb=[line("Demontaža, instalacije i keramika","radovi",4300),line("Hidroizolacija","radovi",320),line("Odvoz šute","prijevoz",180)];
 for(const [w,total,items] of [[a,5000,qa],[b,4800,qb]])ok(await w.db.rpc("submit_contractor_quote",{p_project_id:pid,p_total_eur:total,p_description:"Sintetička ponuda; materijal i rok prema dogovoru.",p_items:items}),"two genuine contractor submissions");
 const qs=ok(await c.db.from("quotes").select("id,contractor_id").eq("project_id",pid),"client reads both quotes"),aid=qs.find(q=>q.contractor_id===a.id).id,bid=qs.find(q=>q.contractor_id===b.id).id;
 denied(await c.db.rpc("save_internal_quote_comparison",{p_project:pid,p_a:aid,p_b:bid,p_scope_confirmed:true}),"Free direct RPC denied");
 const insertExternal=async(name,total)=>ok(await c.db.from("external_quotes").insert({project_id:pid,client_id:c.id,file_path:c.id+"/"+pid+"/"+randomUUID()+"-"+name+".pdf",file_name:name+".pdf",mime_type:"application/pdf",total_eur:total}).select("id").single(),"synthetic external quote metadata").id;
 const ea=await insertExternal("A-dopunjeno",5000),eb=await insertExternal("B",4800),before=await insertExternal("A-prije-pojasnjenja",3600);
 const la=[externalLine("Demontaža, instalacije i keramika",3600,"net",25,"excluded"),externalLine("Hidroizolacija",260,"net",25),externalLine("Odvoz šute",140,"net",25)];
 const lb=la.map((r,i)=>({...r,amount:[4300,320,180][i],vat_mode:"gross",vat_rate:null}));
 const ext=(actor,x=ea,y=eb,aa=la,bb=lb,scope=true,gross=true)=>actor.db.rpc("save_external_quote_comparison",{p_project:pid,p_a:x,p_b:y,p_lines_a:aa,p_lines_b:bb,p_totals_gross_confirmed:gross,p_scope_confirmed:scope});
 denied(await ext(c),"Free external RPC denied");
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
 for(const width of (process.env.PLAN_WIDTHS||"320,390,1440").split(",").map(Number)){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600,acceptDownloads:true});
  await context.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  const page=await context.newPage();
  await page.goto(app.origin+"/prijava?mode=login&next=%2Fdashboard");await page.getByLabel("E-mail",{exact:true}).fill(c.email);await page.getByLabel("Lozinka",{exact:true}).fill(c.password);await page.getByRole("button",{name:"Prijavi se",exact:true}).click();
  await page.waitForURL("**/dashboard",{timeout:30000});await page.goto(app.origin+"/projekt/"+pid+"#ponude");
  await expect(page.getByRole("heading",{name:"Primljene ponude",exact:true})).toBeVisible({timeout:30000});
  if(width===320){
    await expect(page.getByText(/Ta je funkcija dostupna samo uz aktivan Premium/)).toBeVisible();await expect(page.getByText("Najniži iznos",{exact:true})).toHaveCount(0);await expect(page.getByRole("button",{name:/^Preuzmi PDF ponude:/})).toHaveCount(2);
    sql("update public.client_subscriptions set plan='premium',status='active',billing_interval='month',current_period_end=now()+interval '1 month' where client_id='"+c.id+"'");
    await page.reload();
  }
  const internal=page.getByRole("region",{name:"Usporedba RENOVA ponuda",exact:true});
  await expect(internal.getByLabel("Ponuda A",{exact:true})).toBeVisible({timeout:20000}).catch(async e=>{console.log("Internal comparison state:",await internal.innerText());throw e});
  await internal.getByLabel("Ponuda A",{exact:true}).selectOption(aid);
  await internal.getByLabel("Ponuda B",{exact:true}).selectOption(bid);
  await internal.getByRole("checkbox").check();await internal.getByRole("button",{name:"Usporedi RENOVA ponude i spremi nalaz"}).click();
  await expect(internal.getByText(/Razlika potvrđenih iznosa: 200,00/)).toBeVisible({timeout:30000});
  await expect(internal.getByRole("heading",{name:"Pitanja prije potpisa"})).toBeVisible();
  const saved=page.getByRole("region",{name:"Spremljeni nalazi usporedbe",exact:true});
  await expect(saved.getByRole("button",{name:"Preuzmi nalaz u PDF-u"}).first()).toBeVisible();
  const download=page.waitForEvent("download");await saved.getByRole("button",{name:"Preuzmi nalaz u PDF-u"}).first().click();const pdf=await download;await pdf.saveAs("/tmp/renova-native-compare-"+width+".pdf");
  assert.match(execFileSync("pdftotext",["/tmp/renova-native-compare-"+width+".pdf","-"],{encoding:"utf8"}),/200,00/);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);assert.equal(overflow,false,"no horizontal overflow "+width);
  if(width===390){
    const external=page.getByRole("region",{name:"Usporedba vanjskih ponuda",exact:true});
    const field=(label)=>external.getByRole("group",{name:"Ponuda "+label,exact:true});
    for(const [label,id,lines] of [["A",before,[{...la[0],vat_mode:"unknown",vat_rate:null,material:"unknown"}]],["B",eb,lb]]){
      const f=field(label);await f.getByLabel("Datoteka").selectOption(id);
      for(let i=0;i<lines.length;i++){if(i)await f.getByRole("button",{name:"Dodaj stavku"}).click();const g=f.getByRole("group",{name:"Stavka "+(i+1),exact:true}),l=lines[i];await g.getByLabel("Naziv rada").fill(l.name);await g.getByLabel("Točan opseg rada (iz dokumenta)").fill(l.scope);await g.getByLabel("Količina").fill(String(l.quantity));await g.getByLabel("Jedinica").fill(l.unit);await g.getByLabel("Materijal").selectOption(l.material);await g.getByLabel("Ukupna cijena stavke (€)").fill(String(l.amount));await g.getByLabel("PDV",{exact:true}).selectOption(l.vat_mode);if(l.vat_mode==="net")await g.getByLabel("Stopa PDV-a navedena na ponudi").selectOption(String(l.vat_rate));}
    }
    await external.getByRole("button",{name:"Usporedi vanjske ponude i spremi nalaz"}).click();
    await expect(external.getByText(/Nema potvrđene usporedivosti/)).toBeVisible();await expect(external.getByText(/Stavke bez jednoznačnog parnjaka u ponudi A/)).toBeVisible();await expect(external.getByText(/Razlika potvrđenih iznosa/)).toHaveCount(0);
  }
  console.log("PASS actual project browser, two contractor offers, saved PDF, no horizontal overflow",width);
  await context.close();
 }
 }finally{await browser.close()}
 const got=ok(await ext(c),"corrected external");assert.equal(got.comparable,true);assert.equal(got.gross_a,5000);assert.equal(got.gross_b,4800);assert.equal(got.price_difference,200);assert.deepEqual(got.missing_a,[]);assert.ok(got.questions.length>=3);
 for(const result of [ok(await ext(c,before,eb,[{...la[0],vat_mode:"unknown",material:"unknown",vat_rate:null}],lb,false,false),"uncertain"),ok(await ext(c,ea,eb,la,[...lb.slice(0,2),{...lb[2],amount:179.99}]),"cent mismatch"),ok(await ext(c,ea,eb,la,lb,false,true),"scope not confirmed")]){assert.equal(result.comparable,false);assert.equal(result.price_difference,null);}
 denied(await ext(f),"other client cannot compare");denied(await ext(a),"contractor cannot compare");
 denied(await c.db.from("saved_quote_comparisons").insert({client_id:c.id,project_id:pid,source_kind:"internal",quote_a:aid,quote_b:bid,evidence:{comparable:true}}),"direct result forgery denied");
 denied(await f.db.rpc("premium_saved_comparison_report",{p_comparison:got.saved_id}),"foreign report denied");
 sql("update public.client_subscriptions set current_period_end=now()-interval '1 second' where client_id='"+c.id+"'");
 denied(await ext(c),"expired compare denied");denied(await c.db.rpc("premium_saved_comparison_report",{p_comparison:got.saved_id}),"expired PDF denied");assert.ok(ok(await c.db.from("saved_quote_comparisons").select("id").eq("id",got.saved_id),"read own old report").length===1);
 console.log("PASS native REST exact 5000/4800, missing/unknown/cent mismatch, entitlement and isolation, forged write denied, expiry preserves old report.");
})().catch(e=>{console.error(e);process.exit(1)});
