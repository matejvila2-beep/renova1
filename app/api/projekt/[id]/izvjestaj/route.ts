import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {jsPDF} from "jspdf";
import {premiumClient} from "@/lib/supabase/premium-client";

const headers={"Cache-Control":"private, no-store"};
const money=(value:unknown)=>value==null?"nije navedeno":new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"}).format(Number(value));

export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const db=await premiumClient(id);
 if(!db)return new Response(null,{status:403,headers});
 const [project,tasks,quotes,expenses,updates]=await Promise.all([
  db.from("projects").select("title,city,property_type,area_m2,status,budget_eur,description").eq("id",id).single(),
  db.from("project_tasks").select("phase,title,is_completed,planned_start,planned_end,estimated_cost_eur").eq("project_id",id).order("created_at"),
  db.from("quotes").select("id,contractor_id,status,total_eur,description,quote_line_items(name,quantity,unit,line_total_eur)").eq("project_id",id).order("created_at"),
  db.from("project_expenses").select("expense_date,title,amount_eur").eq("project_id",id).order("expense_date"),
  db.from("project_updates").select("title,body").eq("project_id",id).order("created_at"),
 ]);
 if(!project.data||!tasks.data||!quotes.data||!expenses.data||!updates.data)return new Response(null,{status:503,headers});
 const companies=new Map<string,string>();
 if(quotes.data.length){
  const result=await db.from("contractor_profiles").select("user_id,company_name").in("user_id",quotes.data.map(q=>q.contractor_id));
  if(result.error)return new Response(null,{status:503,headers});
  for(const company of result.data)companies.set(company.user_id,company.company_name);
 }
 const pdf=new jsPDF({unit:"mm",format:"a4",compress:true});
 const font=await readFile(join(process.cwd(),"public/fonts/dejavu-sans-quote.ttf"));
 pdf.addFileToVFS("RenovaSans.ttf",font.toString("binary"));
 pdf.addFont("RenovaSans.ttf","RenovaSans","normal");
 pdf.setFont("RenovaSans");
 let y=20;
 function line(value:string,size=10){
  pdf.setFontSize(size);
  for(const part of pdf.splitTextToSize(value,174)){
   if(y>275){pdf.addPage();y=20}
   pdf.text(part,18,y);
   y+=size*0.52;
  }
  y+=2;
 }
 const p=project.data;
 line("RENOVA  /  "+p.title,16);
 line([p.city,p.property_type,p.area_m2+" m²",p.status].join(" · "));
 line("Budžet: "+money(p.budget_eur));
 if(p.description)line(p.description);
 line("Plan radova",14);
 for(const t of tasks.data)line([t.phase,t.title,t.is_completed?"dovršeno":"otvoreno",t.planned_start,t.planned_end,t.estimated_cost_eur>0?money(t.estimated_cost_eur):null].filter(Boolean).join(" · "));
 line("Ponude",14);
 for(const q of quotes.data){
  line([companies.get(q.contractor_id)||"Izvođač",q.status,money(q.total_eur)].join(" · "),12);
  if(q.description)line(q.description);
  for(const item of q.quote_line_items)line([item.name,item.quantity+" "+item.unit,money(item.line_total_eur)].join(" · "));
 }
 line("Evidentirani troškovi",14);
 for(const e of expenses.data)line([e.expense_date,e.title,money(e.amount_eur)].join(" · "));
 if(expenses.data.length)line("Zbroj evidentiranih troškova: "+money(expenses.data.reduce((sum,e)=>sum+Number(e.amount_eur),0)));
 line("Novosti",14);
 for(const update of updates.data)line([update.title,update.body].filter(Boolean).join(" · "));
 line("Privatne poruke, fotografije i poveznice na račune nisu uključene.");
 return new Response(pdf.output("arraybuffer"),{headers:{...headers,"Content-Type":"application/pdf","Content-Disposition":"attachment; filename=RENOVA-projekt.pdf"}});
}
