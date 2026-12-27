import assert from "node:assert/strict";
import {describeQuoteAllowance, readQuoteAllowance,readConsistentPreviewAllowance, resolveRenovaPackage} from "../../lib/renova-package-state.ts";
import {getProjectNextAction,isQuoteMonthlyLimit,getQuoteSaveError} from "../../lib/project-next-action.ts";

const resetsAt="2027-01-01T00:00:00+01:00";
function quota(used, monthly_limit=3) {
 return readQuoteAllowance([{enabled:true, used, monthly_limit, resets_at:resetsAt}]);
}
assert.equal(describeQuoteAllowance(quota(0)), "Možeš poslati još 3 ovaj mjesec.");
assert.equal(describeQuoteAllowance(quota(2)), "Ostala je još 1 ponuda.");
assert.equal(describeQuoteAllowance(quota(3)), "Mjesečni limit je dosegnut.");
assert.equal(describeQuoteAllowance(quota(29,30)), "Ostala je još 1 ponuda.");
assert.equal(describeQuoteAllowance(quota(30,30)), "Mjesečni limit je dosegnut.");
assert.equal(describeQuoteAllowance(quota(12)), "Mjesečni limit je dosegnut.");
assert.equal(readQuoteAllowance({enabled:false,used:0,monthly_limit:3,resets_at:resetsAt}),null);
assert.equal(readQuoteAllowance({enabled:true,used:0,monthly_limit:3,resets_at:"unknown"}),null);
assert.equal(resolveRenovaPackage(false,true,null),"not_ready");
assert.equal(resolveRenovaPackage(true,null,new Error()),"unverified");
const legitimate={code:"P0001",message:"RENOVA_QUOTE_MONTHLY_LIMIT"};
assert.equal(isQuoteMonthlyLimit(legitimate),true);
assert.equal(isQuoteMonthlyLimit({...legitimate,code:"42501"}),false);
assert.equal(isQuoteMonthlyLimit({...legitimate,message:legitimate.message+"?"}),false);
assert.equal(isQuoteMonthlyLimit(null),false);
assert.match(getQuoteSaveError(legitimate),/Ponuda nije poslana i unos ostaje u obrascu/);
console.log("Free and Pro allowances, downgrade, inactive rules and recognized limit errors passed.");

const readAt=Date.parse("2026-12-28T15:00:00Z");
const freeQuota={enabled:true,used:2,monthly_limit:3,resets_at:"2027-01-01T00:00:00+01:00"};
assert.equal(readConsistentPreviewAllowance("free",freeQuota,readAt)?.used,2);
assert.equal(readConsistentPreviewAllowance("paid",freeQuota,readAt),null);
assert.equal(readConsistentPreviewAllowance("unverified",freeQuota,readAt),null);
assert.equal(readConsistentPreviewAllowance("paid",{...freeQuota,monthly_limit:30},readAt)?.limit,30);

assert.equal(readConsistentPreviewAllowance("free",freeQuota,Date.parse("2026-12-31T23:00:00Z")),null);
assert.equal(readConsistentPreviewAllowance("free",freeQuota,Date.parse("2026-12-31T22:59:59Z"))?.used,2);

const owner={role:"client",isOwner:true,isMember:true,status:"quoted",quoteCount:2,sentQuotes:2,acceptedQuote:false,pendingInterests:0,hasReview:false};
assert.equal(getProjectNextAction(owner)?.action,"Usporedi ponude");
assert.equal(getProjectNextAction({...owner,status:"open",sentQuotes:1,quoteCount:1})?.action,"Pregledaj ponudu");
assert.equal(getProjectNextAction({...owner,acceptedQuote:true})?.target,"#plan-radova");
assert.equal(getProjectNextAction({...owner,isOwner:false})?.action,undefined);
