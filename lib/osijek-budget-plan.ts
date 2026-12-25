import { toCents } from "./osijek-quote-compare";

export const BUDGET_FIELDS = ["limit","quote","materials","other","reserve"] as const;
export type BudgetFields = Record<typeof BUDGET_FIELDS[number],string>;
export const EMPTY_BUDGET:BudgetFields={limit:"",quote:"",materials:"",other:"",reserve:""};

export function buildBudget(fields:BudgetFields) {
  const values=Object.fromEntries(BUDGET_FIELDS.map((key)=>[key,toCents(fields[key])])) as Record<typeof BUDGET_FIELDS[number],number|null>;
  const invalid=BUDGET_FIELDS.filter((key)=>fields[key].trim()!==""&&values[key]===null);
  const optional=["materials","other","reserve"] as const;
  const emptyOptional=optional.filter((key)=>fields[key].trim()==="");
  const extras=optional.reduce((sum,key)=>sum+(values[key]??0),0);
  const total=values.quote===null||invalid.some((key)=>key!=="limit")?null:values.quote+extras;
  const balance=values.limit===null||total===null?null:values.limit-total;
  return {values,invalid,emptyOptional,extras,total,balance};
}
