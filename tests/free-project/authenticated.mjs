import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";

const api=process.env.API_URL;
assert.ok(api && ["127.0.0.1","localhost"].includes(new URL(api).hostname),"Only disposable local Supabase may be used");
const auth={persistSession:false,autoRefreshToken:false};
const ops=createClient(api,process.env.SERVICE_ROLE_KEY,{auth});
const connect=()=>createClient(api,process.env.ANON_KEY,{auth});
function ok(r,message){assert.ok(!r.error,message+": "+(r.error?.message??""));return r.data;}
async function account(label,role){
 const email=label+"@renova.invalid",password=randomUUID();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:label,...(role==="contractor"?{company_name:label,services:["Keramika"],service_areas:["Osijek"]}:{})}}),"Create synthetic "+label);
 const db=connect();
 ok(await db.auth.signInWithPassword({email,password}),"GoTrue password sign-in "+label);
 return {id:user.id,db};
}
const client=await account("ProjectOwner","client");
const contractor=await account("FreeContractor","contractor");
const outsider=await account("OutsideClient","client");
const second=await account("OtherContractor","contractor");
const anon=connect();
assert.equal(ok(await contractor.db.from("contractor_subscriptions").select("plan").eq("contractor_id",contractor.id).single(),"Free plan").plan,"free");
const general=ok(await client.db.from("projects").insert({client_id:client.id,title:"Synthetic bathroom renovation",property_type:"Kupaonica",city:"Osijek",area_m2:7,budget_eur:1200,description:"Synthetic test",status:"open"}).select("id,status").single(),"Client opens project");
assert.equal(general.status,"open");
const project=general.id;
ok(await client.db.from("project_tasks").insert({project_id:project,created_by:client.id,phase:"Keramika",title:"Synthetic project task",weight:1,planned_start:"2026-12-27",planned_end:"2026-12-29",estimated_cost_eur:0}),"Client seeds plan as project form does");
const contractorRead=ok(await contractor.db.from("projects").select("id,status").eq("id",project).single(),"Contractor sees authorised open work");
assert.equal(contractorRead.id,project);
assert.deepEqual(ok(await outsider.db.from("projects").select("id").eq("id",project),"Unrelated client visibility boundary"),[]);
assert.deepEqual(ok(await contractor.db.from("project_tasks").select("id").eq("project_id",project),"Open lead does not reveal participant-only tasks"),[]);
const params={p_project_id:project,p_total_eur:125,p_description:"Synthetic free offer",p_items:[{name:"Keramičarski radovi",category:"radovi",quantity:5,unit:"m2",unit_price_eur:20,vat_rate_percent:25,price_includes_vat:false,line_total_eur:125}]};
assert.ok((await anon.rpc("submit_contractor_quote",params)).error,"Anonymous cannot quote");
assert.ok((await client.db.rpc("submit_contractor_quote",params)).error,"Client cannot quote");
const quote=ok(await contractor.db.rpc("submit_contractor_quote",params),"Free contractor submits atomic quote");
assert.ok(quote);
const quoteRow=ok(await client.db.from("quotes").select("id,status,total_eur").eq("id",quote).single(),"Client sees quote");
assert.equal(quoteRow.status,"sent");
assert.equal(quoteRow.total_eur,125);
assert.equal(ok(await client.db.from("quote_line_items").select("line_total_eur").eq("quote_id",quote),"Client sees atomic line items").length,1);
assert.deepEqual(ok(await second.db.from("quotes").select("id").eq("id",quote),"Other contractor cannot see private quote"),[]);
const unauthorised=await contractor.db.from("quotes").update({status:"accepted"}).eq("id",quote).select("id");
assert.ok(unauthorised.error||unauthorised.data.length===0,"Contractor cannot accept their own quote");
const decision=ok(await client.db.from("quotes").update({status:"accepted"}).eq("id",quote).select("status").single(),"Project owner accepts quote");
assert.equal(decision.status,"accepted");
assert.equal(ok(await contractor.db.from("projects").select("status").eq("id",project).single(),"Selected contractor sees closed project").status,"quoted");
assert.equal(ok(await contractor.db.from("project_members").select("member_role").eq("project_id",project).eq("user_id",contractor.id).single(),"Acceptance adds contractor membership").member_role,"contractor");
assert.deepEqual(ok(await second.db.from("projects").select("id").eq("id",project),"Other contractor loses access after decision"),[]);
assert.equal(ok(await contractor.db.from("project_tasks").select("id").eq("project_id",project),"Selected contractor sees participant tasks").length,1);
const direct=ok(await client.db.rpc("create_contractor_inquiry",{p_contractor_ids:[contractor.id],p_title:"Synthetic direct request",p_property_type:"Kupaonica",p_city:"Osijek",p_area_m2:7,p_budget_eur:800,p_description:"Synthetic directed request"}),"Client sends directed request");
assert.equal(ok(await contractor.db.from("project_members").select("member_role").eq("project_id",direct).eq("user_id",contractor.id).single(),"Named contractor receives member access").member_role,"contractor");
assert.equal(ok(await contractor.db.from("notifications").select("notification_type").eq("project_id",direct).eq("notification_type","new_project_inquiry").single(),"Named contractor sees inquiry notification").notification_type,"new_project_inquiry");
console.log("Passed genuine local GoTrue/PostgREST free project creation, authorised contractor work, atomic quote, client acceptance, status and membership, direct request and role boundaries.");
const task=ok(await client.db.from("project_tasks").select("id,is_completed").eq("project_id",project).single(),"Owner reads own task");
const patch=await contractor.db.from("project_tasks").update({is_completed:true}).eq("id",task.id).select("id");
assert.ok(patch.error||patch.data.length===0,"Selected contractor cannot edit client task");
const toggled=ok(await client.db.from("project_tasks").update({is_completed:true}).eq("id",task.id).select("is_completed,completed_at").single(),"Owner checks off task");
assert.equal(toggled.is_completed,true);assert.ok(toggled.completed_at);
assert.equal(ok(await client.db.from("projects").select("progress_percent").eq("id",project).single(),"Progress recalculated when task checked").progress_percent,100);
const reopened=ok(await client.db.from("project_tasks").update({is_completed:false}).eq("id",task.id).select("is_completed,completed_at").single(),"Owner reopens task");
assert.equal(reopened.is_completed,false);assert.equal(reopened.completed_at,null);
assert.equal(ok(await client.db.from("projects").select("progress_percent").eq("id",project).single(),"Progress recalculated when task reopened").progress_percent,0);
console.log("Passed owner-only task toggle, timestamps and 0→100→0 project progress.");

const send=(person,body)=>person.db.from("project_messages").insert({project_id:project,sender_id:person.id,body});
ok(await send(client,"Synthetic client message"),"Client sends member message");
ok(await send(contractor,"Synthetic contractor reply"),"Selected contractor sends member reply");
for(const member of [client,contractor]){
 const messages=ok(await member.db.from("project_messages").select("body").eq("project_id",project),"Member reads private chat");
 assert.deepEqual(messages.map(x=>x.body).sort(),["Synthetic client message","Synthetic contractor reply"]);
}
assert.deepEqual(ok(await outsider.db.from("project_messages").select("id").eq("project_id",project),"Unrelated client cannot read project chat"),[]);
assert.ok((await send(second,"Synthetic unrelated contractor message")).error,"Unrelated contractor cannot post to project chat");
console.log("Passed two-party member chat and unrelated read/write denials.");

const expense={project_id:project,created_by:client.id,category:"materijal",title:"Synthetic tile expense",vendor:"Synthetic store",amount_eur:24.50,expense_date:"2026-12-27",notes:null,receipt_path:null};
const savedExpense=ok(await client.db.from("project_expenses").insert(expense).select("id,amount_eur").single(),"Owner saves expense");
assert.equal(savedExpense.amount_eur,24.5);
assert.ok((await contractor.db.from("project_expenses").insert({...expense,created_by:contractor.id})).error,"Project member cannot add owner's expenses");
assert.deepEqual(ok(await outsider.db.from("project_expenses").select("id").eq("id",savedExpense.id),"Unrelated client cannot read expense"),[]);
const expenseDelete=await contractor.db.from("project_expenses").delete().eq("id",savedExpense.id).select("id");
assert.ok(expenseDelete.error||expenseDelete.data.length===0,"Contractor cannot delete owner's expense");
assert.equal(ok(await contractor.db.from("project_expenses").select("id").eq("id",savedExpense.id).single(),"Project member can read expense").id,savedExpense.id);
assert.equal(ok(await client.db.from("project_expenses").delete().eq("id",savedExpense.id).select("id").single(),"Owner removes expense").id,savedExpense.id);
console.log("Passed owner expense create/read/delete and authorised member versus unrelated access.");

const filename="synthetic.png",mime="image/png";
const filePath=client.id+"/"+project+"/"+randomUUID()+"-"+filename;
const photo=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jq7sAAAAASUVORK5CYII=","base64");
ok(await client.db.storage.from("external-quotes").upload(filePath,photo,{contentType:mime,upsert:false}),"Client uploads synthetic private quote photo");
const outsideQuote={project_id:project,client_id:client.id,file_path:filePath,file_name:filename,mime_type:mime,total_eur:200,notes:"Synthetic external quote",assessment:"pending"};
const outside=ok(await client.db.from("external_quotes").insert(outsideQuote).select("id,total_eur").single(),"Client saves manual external offer metadata");
assert.equal(outside.total_eur,200);
assert.ok(ok(await client.db.storage.from("external-quotes").createSignedUrl(filePath,60),"Owner can sign private offer photo").signedUrl);
for(const person of [contractor,outsider]){
 assert.deepEqual(ok(await person.db.from("external_quotes").select("id").eq("id",outside.id),"Other role cannot read private external offer"),[]);
 assert.ok((await person.db.storage.from("external-quotes").createSignedUrl(filePath,60)).error,"Other role cannot sign private offer photo");
}
console.log("Passed manual external offer private upload, total and notes, with owner-only metadata and signed URL; browser-only comparison not exercised.");

const review={project_id:project,client_id:client.id,contractor_id:contractor.id,rating:5,comment:"Synthetic local verification only"};
assert.ok((await client.db.from("contractor_reviews").insert(review)).error,"Review rejected before completed status");
assert.ok((await contractor.db.rpc("complete_project",{p_project_id:project})).error,"Selected contractor cannot complete client project");
assert.ok((await client.db.from("projects").update({status:"completed"}).eq("id",project)).error,"Direct owner status edits remain denied");
assert.ok((await client.db.rpc("complete_project",{p_project_id:direct})).error,"Owner cannot complete a project without an accepted quote");
assert.equal(ok(await contractor.db.from("notifications").select("id").eq("project_id",project).eq("notification_type","quote_accepted"),"Quote decision notification preserved").length,1);
const statusNotices=()=>contractor.db.from("notifications").select("id").eq("project_id",project).eq("notification_type","project_status");
const before=ok(await statusNotices(),"Status notices before completion").length;
ok(await client.db.rpc("complete_project",{p_project_id:project}),"Project owner completes accepted project");
ok(await client.db.rpc("complete_project",{p_project_id:project}),"Owner completion retry is safe");
assert.equal(ok(await statusNotices(),"Completion sends only one status notification on retry").length,before+1);
assert.equal(ok(await client.db.from("quotes").select("status").eq("id",quote).single(),"Accepted quote unchanged after completion").status,"accepted");
assert.equal(ok(await client.db.from("projects").select("status").eq("id",project).single(),"Completion persisted").status,"completed");
console.log("Passed owner-only completion after accepted quote.");

assert.ok((await outsider.db.from("contractor_reviews").insert({...review,client_id:outsider.id})).error,"Other client cannot review completed project");
assert.ok((await client.db.from("contractor_reviews").insert({...review,contractor_id:second.id})).error,"Owner cannot review contractor without accepted quote");
const published=ok(await client.db.from("contractor_reviews").insert(review).select("id,rating").single(),"Owner reviews accepted contractor once after completion");
assert.equal(published.rating,5);
const repeated=await client.db.from("contractor_reviews").insert(review);
assert.equal(repeated.error?.code,"23505","Review is unique per completed project");
assert.equal(ok(await anon.from("contractor_reviews").select("rating").eq("id",published.id).single(),"Synthetic completed review is visible to public local reader").rating,5);
console.log("Passed review only after completed, accepted contractor only, one per project, public read on disposable local stack.");

const company={user_id:contractor.id,company_name:"Synthetic Osijek Renovation",description:"Synthetic contractor profile",services:["Keramika"],service_areas:["Osijek","Čepin"],website:"https://example.invalid",logo_path:null,portfolio_paths:[]};
ok(await contractor.db.from("profiles").update({phone:null,city:"Osijek"}).eq("id",contractor.id),"Contractor saves own account basics");
const companySaved=ok(await contractor.db.from("contractor_profiles").upsert(company,{onConflict:"user_id"}).select("company_name,service_areas").single(),"Contractor saves own public profile");
assert.equal(companySaved.company_name,company.company_name);
assert.deepEqual(companySaved.service_areas,company.service_areas);
const forbiddenEdit=await second.db.from("contractor_profiles").update({company_name:"Wrong owner"}).eq("user_id",contractor.id).select("user_id");
assert.ok(forbiddenEdit.error||forbiddenEdit.data.length===0,"A different contractor cannot update the company");
assert.equal(ok(await contractor.db.from("contractor_profiles").select("company_name").eq("user_id",contractor.id).single(),"Saved profile stays unchanged").company_name,company.company_name);
console.log("Passed contractor own profile save with no file uploads and unrelated company edit denial.");

const target=ok(await client.db.from("projects").insert({client_id:client.id,title:"Synthetic interest-only renovation",property_type:"Kupaonica",city:"Osijek",area_m2:9,status:"open"}).select("id").single(),"Open project for contractor interest").id;
const expression={p_project_id:target,p_start_date:"2099-01-03",p_end_date:"2099-01-04",p_message:"Synthetic proposed window"};
assert.ok((await anon.rpc("express_contractor_interest",expression)).error,"Anonymous cannot express interest");
assert.ok((await client.db.rpc("express_contractor_interest",expression)).error,"Client cannot express contractor interest");
assert.match((await contractor.db.rpc("express_contractor_interest",{...expression,p_start_date:"2000-01-03"})).error?.message??"",/prošlosti/,"Past proposed date is rejected by later migration");
const interestId=ok(await contractor.db.rpc("express_contractor_interest",expression),"Contractor expresses interest in open project");
for(const party of [contractor,client]){
 const row=ok(await party.db.from("contractor_interests").select("status,contractor_id,proposed_start_date").eq("id",interestId).single(),"Interest visible to sender and owner");
 assert.equal(row.status,"pending");assert.equal(row.contractor_id,contractor.id);assert.equal(row.proposed_start_date,expression.p_start_date);
}
for(const party of [outsider,second])assert.deepEqual(ok(await party.db.from("contractor_interests").select("id").eq("id",interestId),"Unrelated role cannot read private interest"),[]);
assert.deepEqual(ok(await contractor.db.from("project_members").select("user_id").eq("project_id",target).eq("user_id",contractor.id),"Interest alone grants no membership"),[]);
const pendingRetry=await contractor.db.rpc("express_contractor_interest",expression);
assert.equal(pendingRetry.error?.code,"23505","Pending duplicate is rejected with unique conflict");
const decide={p_interest_id:interestId,p_decision:"accepted"};
assert.ok((await contractor.db.rpc("decide_contractor_interest",decide)).error,"Sender cannot accept own interest");
assert.ok((await outsider.db.rpc("decide_contractor_interest",decide)).error,"Unrelated client cannot decide interest");
ok(await client.db.rpc("decide_contractor_interest",decide),"Owner accepts contractor interest");
assert.equal(ok(await contractor.db.from("contractor_interests").select("status").eq("id",interestId).single(),"Sender sees accepted interest").status,"accepted");
assert.equal(ok(await contractor.db.from("project_members").select("member_role").eq("project_id",target).eq("user_id",contractor.id).single(),"Owner acceptance grants contractor membership").member_role,"contractor");
assert.equal(ok(await client.db.from("projects").select("status").eq("id",target).single(),"Accepting interest does not advance project status").status,"open");
assert.deepEqual(ok(await client.db.from("quotes").select("id").eq("project_id",target),"Interest is not a quote"),[]);
assert.equal(ok(await contractor.db.from("notifications").select("notification_type").eq("project_id",target).eq("notification_type","new_project_inquiry").single(),"Accepted contractor sees local in-app decision notification").notification_type,"new_project_inquiry");
console.log("Passed free contractor interest, prior-date denial, sender/owner visibility, outsider denial, owner acceptance and membership with no quote or status change.");

async function repeatDecision(projectId,id,decision,memberCount){
 const notices=()=>client.db.from("notifications").select("id").eq("project_id",projectId).eq("notification_type","new_project_inquiry");
 const initial=ok(await notices(),"Owner has initial interest notification").length;
 assert.equal(initial,1);
 const repeated=await contractor.db.rpc("express_contractor_interest",{...expression,p_project_id:projectId});
 assert.equal(repeated.error?.code,"23505","Decided duplicate is rejected with unique conflict");
 assert.equal(ok(await contractor.db.from("contractor_interests").select("status").eq("id",id).single(),"Interest survives repeat").status,decision,"The decision must not be reset by re-expression");
 assert.equal(ok(await contractor.db.from("project_members").select("user_id").eq("project_id",projectId).eq("user_id",contractor.id),"Membership after repeat").length,memberCount);
 assert.equal(ok(await notices(),"Owner notification count after repeat").length,initial,"Owner must not receive another notification");
}
await repeatDecision(target,interestId,"accepted",1);
const declinedProject=ok(await client.db.from("projects").insert({client_id:client.id,title:"Synthetic declined interest",property_type:"Kupaonica",city:"Osijek",area_m2:9,status:"open"}).select("id").single(),"Create project with declined interest").id;
const declinedId=ok(await contractor.db.rpc("express_contractor_interest",{...expression,p_project_id:declinedProject}),"Express second interest");
ok(await client.db.rpc("decide_contractor_interest",{p_interest_id:declinedId,p_decision:"declined"}),"Owner declines interest");
await repeatDecision(declinedProject,declinedId,"declined",0);
console.log("Passed post-decision retries for accepted and declined interest: stable decisions and membership, no duplicate owner notification.");

const formalId=ok(await contractor.db.rpc("submit_contractor_quote",{...params,p_project_id:target}),"Formal quote remains available after accepted interest");
assert.equal(ok(await client.db.from("quotes").select("id,status").eq("id",formalId).single(),"Owner sees separate formal quote").status,"sent");
assert.equal(ok(await contractor.db.from("contractor_interests").select("status").eq("id",interestId).single(),"Formal quote leaves specific interest accepted").status,"accepted");
console.log("Passed distinct manual quote after accepted interest.");
