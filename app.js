
'use strict';
const KEY='hollywood-payroll-register-v1';
const money=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
const allowances=['DA / retaining allowance','House rent allowance','Skill allowance','Responsibility allowance','Conveyance allowance','Meal allowance','Other fixed allowance'];
const incentiveNames=['Attendance and punctuality','Garment quality','On-time service','Handover accuracy','Profitable customer growth'];
const oldDefaultRates=[0,3000,1000,1000,500,0,0].map(v=>v/13420*100);
const standardHraRate=100; // HRA equals Basic Pay for a 50/50 gross split.
const hraOnlyRates=rate=>allowances.map((_,index)=>index===1?rate:0);
const defaultAllowancePercentages={hra:30,conveyance:5,meal:5,responsibility:5};
const allowanceKeys=['hra','conveyance','meal','responsibility'];
const allowanceLabels={hra:'HRA',conveyance:'Conveyance allowance',meal:'Meal allowance',responsibility:'Responsibility allowance'};
const defaultConfig={auditVersion:12,allowancePercentages:{...defaultAllowancePercentages},rates:hraOnlyRates(standardHraRate),hraSplitVersion:2,allowanceSplitVersion:3,bonusBudgetUsesWages:true,alignBasicToWageTest:true,separateMonthlyBonusOverride:true,caps:[150,400,350,300,0],minWage:12500,otHours:208,otMultiplier:2,pfCap:25000,pfEmployee:12,pfEmployer:12,edli:.5,pfAdmin:.5,esiCap:21000,esiEmployee:.75,esiEmployer:3.25,esiDailyExempt:176,excludedShare:50,bonusLimit:21000,bonusFloor:7000,bonusRate:100/12,gratuityDays:15,gratuityDivisor:26,lwfEmployee:3,lwfEmployer:30,ptLimits:[20000,30000,50000,100000],ptRates:[100,140,170,208],gst:18,gstRecovery:100};
const employeeDefaults={id:'',code:'',name:'',store:'',role:'',basic:0,pf:'Capped',esi:'Auto',pt:true,lwf:true,gratuity:true,bonus:true,agencyFee:0,relief:0,kind:'Employee'};
const legacyGrossBonus='Company budget · one month of gross';
const companyGrossBonus='Company budget · wages after HRA exclusion';
const basicBudgetBonus='Company budget · one month of Basic Pay';
const grossBudgetBonus='Company budget · one month of Gross Salary';
const budgetModes=[companyGrossBonus,basicBudgetBonus,grossBudgetBonus];
const bonusChoices=[companyGrossBonus,basicBudgetBonus,grossBudgetBonus,'Pending review','Use configured rate','Enter annual provision','Not applicable'];
const agencyModes=['None','Percentage','Fixed'];
function agencyMode(e){return agencyModes.includes(e.agencyMode)?e.agencyMode:Number(e.agencyFee)>0?'Percentage':'None'}
function agencyConfigured(e){return agencyMode(e)==='Percentage'?Number(e.agencyFee)>0:agencyMode(e)==='Fixed'?Number(e.agencyFixed)>0:false}
function agencyAmount(e,gross){return agencyMode(e)==='Percentage'?rnd(gross*(e.agencyFee||0)/100):agencyMode(e)==='Fixed'?rnd(e.agencyFixed||0):0}
function bonusSelection(e){return e.bonusMode===legacyGrossBonus?grossBudgetBonus:e.bonusMode??(e.bonus?'Use configured rate':'Not applicable')}
function readBonusChoice(form){
 const mode=form.elements.bonusMode?.value;
 if(!mode)return {bonus:form.elements.bonus?.checked??employeeDefaults.bonus};
 return {bonusMode:mode,bonus:mode==='Use configured rate',bonusAnnual:mode==='Enter annual provision'&&form.elements.bonusAnnual.value!==''?Number(form.elements.bonusAnnual.value):null};
}
const monthKeys=['paid','esiDays','ot','other','bonusCash','tds','deductions','reimburse','oneOff','esiOverride','bonusOverride'];
const snapshot=(value)=>JSON.parse(JSON.stringify(value));
const isoMonth=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
const validMonth=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const days=m=>{const [y,mon]=m.split('-').map(Number);return new Date(y,mon,0).getDate()};
const monthText=m=>new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric'}).format(new Date(m+'-01T12:00:00'));
const rnd=(n,d=2)=>Math.round((n+1e-9)*10**d)/10**d;
const ceil=n=>Math.ceil(n-1e-9);
const total=a=>a.reduce((r,v)=>r+v,0);
const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const cash=n=>money.format(n);
const whole=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
const retiredZoneB='WB laundry unskilled · Zone B · Jul–Dec 2026';
const zoneAWages=[
 {option:'Zone A · Unskilled (laundry) · Jul–Dec 2026',category:'Unskilled',monthly:10558,daily:406},
 {option:'Zone A · Semi-skilled (reference) · Jul–Dec 2026',category:'Semi-skilled',monthly:11615,daily:447},
 {option:'Zone A · Skilled (reference) · Jul–Dec 2026',category:'Skilled',monthly:12777,daily:491},
 {option:'Zone A · Highly skilled (reference) · Jul–Dec 2026',category:'Highly skilled',monthly:14054,daily:541}
];
const wbWageFloors=Object.fromEntries(zoneAWages.map(({option,monthly})=>[option,monthly]));
wbWageFloors['WB laundry unskilled · Zone A · Jul–Dec 2026']=10558;
wbWageFloors[retiredZoneB]=9760;
const legacyZoneA='WB laundry unskilled · Zone A · Jul–Dec 2026';
function zoneAWageTable(){
 return '<details><summary>Original Zone A reference rates (July–December 2026)</summary>'+
 '<p>July–December 2026. The laundry entry lists Unskilled. The other figures are reference rates from other entries in the circular. Verify the schedule for the role before using them.</p>'+
 '<div class="table"><table><thead><tr><th>Skill category</th><th class="num">Monthly</th><th class="num">Daily</th></tr></thead><tbody>'+
 zoneAWages.map(({category,monthly,daily})=>'<tr><th scope="row">'+category+'</th><td class="num">'+whole.format(monthly)+'</td><td class="num">'+whole.format(daily)+'</td></tr>').join('')+
 '</tbody></table></div></details>';
}
const customWageFloor='Enter verified monthly rate';
const percentageSplit='Configured percentage split';
const wageStructures=[percentageSplit,...zoneAWages.map(rate=>rate.option),customWageFloor];
function zoneASchedule(c){
 return c?.zoneASchedule??{from:'2026-07',through:'2026-12',monthly:zoneAWages.map(rate=>rate.monthly)};
}
function employeeWageFloor(e,c){
 if(e.wageStructure===customWageFloor)return e.customFloor;
 const option=e.wageStructure===legacyZoneA?zoneAWages[0].option:e.wageStructure;
 const index=zoneAWages.findIndex(rate=>rate.option===option);
 return index>=0?zoneASchedule(c).monthly[index]:option===retiredZoneB?wbWageFloors[retiredZoneB]:0;
}
function datedWageFloorExpired(e,month,c){
 if(!Object.hasOwn(wbWageFloors,e.wageStructure))return false;
 const period=zoneASchedule(e.wageStructure===retiredZoneB?null:c);
 return month<period.from||month>period.through;
}
function contributionWage(wages,e,c){
 return e.pf==='Excluded'?0:e.pf==='Full'?wages:Math.min(wages,c.pfCap);
}
function modelledWageFloor(remuneration,e,c){
 const share=1-c.excludedShare/100, employerRate=c.pfEmployer/100;
 if(e.pf==='Excluded')return share*remuneration;
 const full=share*remuneration/(1-share*employerRate);
 return e.pf==='Full'?full:Math.min(full,share*(remuneration+employerRate*c.pfCap));
}
function basicAtWageFloor(e,c,floor){
 const minimum=Math.min(floor,e.gross);
 if(!c.alignBasicToWageTest)return minimum;
 const modelled=Math.max(minimum,modelledWageFloor(e.gross,e,c));
 const roundedUp=Math.min(e.gross,ceil(modelled));
 const originalPfWage=contributionWage(modelled,e,c);
 const roundedPfWage=contributionWage(roundedUp,e,c);
 const increasesPf=[c.pfEmployee,c.pfEmployer].some(rate=>
  rnd(roundedPfWage*rate/100,0)>rnd(originalPfWage*rate/100,0));
 return increasesPf?Math.max(minimum,Math.floor(modelled)):roundedUp;
}
function allowanceAmounts(e,c){
 const auto=c?.allowancePercentages?null:0;
 return {hra:null,conveyance:auto,conveyanceVerified:false,responsibilityEnabled:false,responsibility:auto,meal:auto,...e.allowanceAmounts};
}
function allocatedAllowances(e,c){
 const a=allowanceAmounts(e,c);
 return (a.conveyance??0)+(a.meal??0)+(a.responsibilityEnabled?(a.responsibility??0):0);
}
function minimumGross(e,c){
 if(['standard','hra-only'].includes(e.salaryPolicy))return Math.ceil(employeeWageFloor(e,c)||c.minWage);
 const a=allowanceAmounts(e,c);
 return allocatedAllowances(e,c)+(a.hra??0)+Math.max(1,employeeWageFloor(e,c)||1);
}
function automaticSalary(e,c){
 const a=allowanceAmounts(e,c), gross=e.gross, rates=c.allowancePercentages;
 const amounts={}, automatic=[];
 for(const k of allowanceKeys){
  if(k==='responsibility'&&!a.responsibilityEnabled){amounts[k]=0;continue}
  if(a[k]===null){amounts[k]=Math.round(gross*rates[k]/100);automatic.push(k)}
  else amounts[k]=a[k];
 }
 const contractualFloor=employeeWageFloor(e,c);
 // The selected wage floor takes priority. Without a selected floor, protect
 // the configurable fallback benchmark wherever possible without changing
 // an explicitly entered allowance or the agreed gross salary.
 const manualTotal=total(allowanceKeys.filter(k=>!automatic.includes(k)).map(k=>amounts[k]));
 const available=Math.max(0,gross-manualTotal);
 const preferredBasic=contractualFloor?basicAtWageFloor(e,c,contractualFloor):Math.max(1,Math.ceil(c.minWage));
 const floor=Math.min(available,preferredBasic);
 let excess=Math.max(0,total(Object.values(amounts))+floor-gross);
 // Reduce automatic HRA first, then automatic conveyance, meal and responsibility.
 // Manual amounts are kept intact; the form rejects a gross below manual amounts plus the required floor.
 for(const k of allowanceKeys){
  if(!automatic.includes(k))continue;
  const reduction=Math.min(excess,amounts[k]);
  amounts[k]-=reduction;
  excess-=reduction;
 }
 const basic=gross-total(Object.values(amounts));
 return [basic,0,amounts.hra,0,amounts.responsibility,amounts.conveyance,amounts.meal,0];
}
// Proposed simplified structure: only Basic and actual qualifying allowances.
// Never suppress statutory wage add-backs or contributions on actual earnings.
function standardSalary(e,c){
 const gross=e.gross, a=allowanceAmounts(e,c);
 const floor=employeeWageFloor(e,c)||c.minWage;
 const basicFloor=Math.min(gross,Math.max(Math.ceil(floor),Math.ceil(gross*.60),Math.ceil(modelledWageFloor(gross,e,c))));
 const conveyance=a.conveyanceVerified?Math.min(gross-basicFloor,Math.round(gross*.05)):0;
 const hra=e.hraApplicable===false?0:Math.max(0,gross-basicFloor-conveyance);
 return [gross-hra-conveyance,0,hra,0,0,conveyance,0,0];
}
function hraOnlyBonusReserve(e,c){
 const gross=e.gross,floor=employeeWageFloor(e,c)||c.minWage;
 return Math.max(gross/12,Math.min(gross,Math.max(floor,c.bonusFloor))*0.20,bonusSelection(e)==='Enter annual provision'?(e.bonusAnnual||0)/12:0);
}
function hraOnlySalary(e,c){
 const gross=e.gross,floor=employeeWageFloor(e,c)||c.minWage;
 if(e.hraApplicable===false)return [gross,0,0,0,0,0,0,0];
 // Use a prudent bonus reserve for the 50% remuneration test (not a new cash allowance).
 // Never reduce the Basic wage target because of a requested PF exclusion.
 const coverage={...e,pf:e.pf==='Full'?'Full':'Capped'};
 const bonusReserve=hraOnlyBonusReserve(e,c);
 const basic=Math.min(gross,Math.max(Math.ceil(floor),Math.ceil(modelledWageFloor(gross+bonusReserve,coverage,c))));
 return [basic,0,gross-basic,0,0,0,0,0];
}
function pfRulesForMonth(c,m){
 // September is transitional: estimate at the new ceiling and request a joining-date/pay-period review.
 return c.pfCap===25000&&m<'2026-09'?{...c,pfCap:15000}:c;
}
function fixedSalary(e,c){
 if(e.salaryPolicy==='hra-only'&&e.gross!==undefined)return hraOnlySalary(e,c);
 if(e.salaryPolicy==='standard'&&e.gross!==undefined)return standardSalary(e,c);
 const floor=employeeWageFloor(e,c);
 // Version 3 uses editable employee-specific cash allowances. Historic snapshots
 // without the version retain their previous split and treatment.
 if(c.allowanceSplitVersion===3&&e.gross!==undefined){
  if(c.allowancePercentages)return automaticSalary(e,c);
  const a=allowanceAmounts(e,c);
  const remaining=e.gross-allocatedAllowances(e,c);
  const basic=a.hra!==null?remaining-a.hra:floor?Math.min(remaining,basicAtWageFloor(e,c,floor)):
   Math.max(1,Math.round(remaining/(1+c.rates[1]/100)));
  return [basic,0,remaining-basic,0,a.responsibilityEnabled?a.responsibility:0,a.conveyance,a.meal,0];
 }
 if(floor&&e.gross!==undefined){
  const basic=basicAtWageFloor(e,c,floor);
  return [basic,0,e.gross-basic,0,0,0,0,0];
 }
 if(e.gross===undefined){
  const b=rnd(e.basic);
  return [b,...c.rates.map(v=>rnd(b*v/100))];
 }
 const weights=[100,...c.rates];
 const exact=weights.map(w=>e.gross*w/total(weights));
 const amounts=exact.map(Math.floor);
 const order=exact.map((v,i)=>({i,remainder:v-amounts[i]})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
 const missing=e.gross-total(amounts);
 for(let i=0;i<missing;i++)amounts[order[i].i]++;
 return amounts;
}
const fixedGross=(e,c)=>rnd(total(fixedSalary(e,c)));
function ptSchedule(c,m){
 const currentDefault=c.ptLimits.every((v,i)=>v===defaultConfig.ptLimits[i])&&c.ptRates.every((v,i)=>v===defaultConfig.ptRates[i]);
 return c.auditVersion===12&&currentDefault&&m<'2026-10'
  ?{limits:[10000,15000,25000,40000],rates:[110,130,150,200]}:{limits:c.ptLimits,rates:c.ptRates};
}
function monthlyDefaults(m){return {paid:days(m),esiDays:days(m),ot:0,other:0,bonusCash:0,tds:0,deductions:0,reimburse:0,oneOff:0,awards:[0,0,0,0,0],esiOverride:null,bonusOverride:null,reviewed:false}}
function pfOffEligibility(e,c,fixed){
 const wages=Math.max(total(fixed)-fixed[2],modelledWageFloor(total(fixed),{...e,pf:'Excluded'},c));
 return {wages,eligible:e.pfPreviouslyCovered!==true&&wages>c.pfCap};
}
function calculate(e,p,c,m,fixed){
 const guarded=e.salaryPolicy==='hra-only';
 if(guarded)c=pfRulesForMonth(c,m);
 if(!fixed)fixed=fixedSalary(e,c);
 const requestedPf=e.pf,requestedEsi=e.esi;
 let pfExclusionRejected=false,esiExclusionRejected=false;
 if(guarded&&requestedPf==='Excluded'){
  pfExclusionRejected=!e.pfExclusionVerified||!pfOffEligibility(e,c,fixed).eligible;
  if(pfExclusionRejected)e={...e,pf:'Capped'};
 }
 const grossFixed=rnd(total(fixed));
 const applicableMin=employeeWageFloor(e,c)||c.minWage;
 const earned=fixed.map(v=>rnd(v*p.paid/days(m)));
 const modern=c.allowanceSplitVersion===3;
 if(modern&&p.responsibilityDays!=null){
  earned[4]=rnd(fixed[4]*Math.max(0,Math.min(p.paid,p.responsibilityDays))/days(m));
 }
 const grossEarned=rnd(total(earned));
 const incentive=rnd(total(p.awards)), ot=rnd(grossFixed/c.otHours*Math.max(2,c.otMultiplier)*p.ot/60);
 const er=c.pfEmployer/100;
 const pfBase=w=>contributionWage(w,e,c);
 const wage=(included,excluded)=>Math.max(included,modelledWageFloor(included+excluded,e,c));
 const verifiedConveyance=modern&&allowanceAmounts(e,c).conveyanceVerified;
 const excludedFixed=fixed[2]+(verifiedConveyance?fixed[5]:0);
 const excludedEarned=earned[2]+(verifiedConveyance?earned[5]:0);
 const fixedIncluded=rnd(grossFixed-excludedFixed);
 const regularWage=wage(fixedIncluded,excludedFixed);
 const statutoryWage=wage(grossEarned-excludedEarned+incentive+p.other,excludedEarned+ot+p.bonusCash);
 const pf=rnd(pfBase(statutoryWage)*c.pfEmployee/100,0);
 const erPf=rnd(pfBase(statutoryWage)*er,0), edli=rnd(Math.min(pfBase(statutoryWage),c.pfCap)*c.edli/100,0);
 const admin=rnd(pfBase(statutoryWage)*c.pfAdmin/100);
 if(guarded&&requestedEsi==='Excluded'&&(regularWage<=c.esiCap||p.esiContinue===true)){
  esiExclusionRejected=true;e={...e,esi:'Auto'};
 }
 const continued=modern&&p.esiContinue===true&&e.esi!=='Excluded';
 const covered=e.esi==='Covered'||continued||(e.esi==='Auto'&&regularWage<=c.esiCap);
 const esiOverrideRejected=guarded&&covered&&p.esiOverride!=null&&p.esiOverride<statutoryWage-.005;
 const ew=covered?(esiOverrideRejected?statutoryWage:(p.esiOverride??statutoryWage)):0;
 const esiStatus=covered?(regularWage>c.esiCap?'Covered · confirmed / continuing contribution period':'Covered · within wage ceiling'):
  e.esi==='Excluded'?'Manually excluded':'Above entry wage ceiling';
 const esiDays=p.esiDays;
 const esi=ew>c.esiDailyExempt*p.esiDays?ceil(ew*c.esiEmployee/100):0, erEsi=ceil(ew*c.esiEmployer/100);
 const gross=rnd(grossEarned+incentive+ot+p.other+p.bonusCash);
 const pts=ptSchedule(c,m),slab=pts.limits.findIndex(x=>gross<=x);
 const pt=e.pt?(slab===0?0:pts.rates[slab<0?3:slab-1]):0;
 const lwf=e.lwf&&['06','12'].includes(m.slice(-2))?c.lwfEmployee:0;
 const take=rnd(gross-pf-esi-pt-lwf-p.tds-p.deductions);
 const bonusMode=bonusSelection(e);
 const confirmedAnnualBonus=bonusMode==='Enter annual provision'?e.bonusAnnual:null;
 const annualBonus=p.bonusOverride??confirmedAnnualBonus;
 const bonusBudgetBase=bonusMode===basicBudgetBonus?fixed[0]:bonusMode===grossBudgetBonus?grossFixed:c.bonusBudgetUsesWages?regularWage:grossFixed;
 const bonusBudgetLabel=bonusMode===basicBudgetBonus?'Basic Pay':bonusMode===grossBudgetBonus||!c.bonusBudgetUsesWages?'Gross Salary':'modelled wages after exclusions and any add-back';
 const bonusWage=Math.min(regularWage,Math.max(applicableMin,c.bonusFloor));
 const rateBonus=bonusWage*c.bonusRate/100;
 const fixedBonus=confirmedAnnualBonus!=null?confirmedAnnualBonus/12:budgetModes.includes(bonusMode)?bonusBudgetBase/12:bonusMode==='Use configured rate'&&regularWage<=c.bonusLimit?Math.max(100/12,rateBonus):0;
 const bonus=p.bonusOverride==null?fixedBonus:p.bonusOverride/12;
 const fixedBonusOverride=c.separateMonthlyBonusOverride?confirmedAnnualBonus:annualBonus;
 const bonusBasis=fixedBonusOverride!=null?cash(fixedBonusOverride)+' ÷ 12':
  budgetModes.includes(bonusMode)?cash(bonusBudgetBase)+' × 8⅓% per month':
  bonusMode==='Pending review'||bonusMode==='Enter annual provision'?'Pending review · excluded from CTC estimate':
  bonusMode==='Not applicable'?'Marked not applicable':
  regularWage>c.bonusLimit?'Above configured eligibility benchmark':
  rateBonus<100/12?'Annual minimum amount ÷ 12':
  cash(bonusWage)+' × '+(Math.abs(c.bonusRate-100/12)<1e-9?'8.33% (exactly 8⅓%)':rnd(c.bonusRate,4)+'%');
 const gratuity=e.gratuity?Math.max(regularWage,statutoryWage)*c.gratuityDays/c.gratuityDivisor/12:0;
 const erLwf=e.lwf?c.lwfEmployer/6:0;
 const leaveDays=Number.isInteger(e.leaveDays)&&e.leaveDays>=0&&e.leaveDays<=365?e.leaveDays:14;
 const leaveAnnual=grossFixed/26*leaveDays;
 const leave=leaveAnnual/12;
 const ctc=rnd(leave+gross+erPf+edli+admin+erEsi+bonus+gratuity+erLwf-p.bonusCash);
 const erCosts=erPf+edli+admin+erEsi+erLwf;
 const regularPf=pfBase(regularWage), regularEsi=covered?ceil(regularWage*c.esiEmployer/100):0;
 const ctcParts=[
  ['Fixed gross pay','Basic Pay + fixed allowances',grossFixed],
  ['Employer PF (including EPS)',cash(regularPf)+' × '+c.pfEmployer+'%',rnd(regularPf*er,0)],
  ['EDLI',cash(Math.min(regularPf,c.pfCap))+' × '+c.edli+'%',rnd(Math.min(regularPf,c.pfCap)*c.edli/100,0)],
  ['PF administration',cash(regularPf)+' × '+c.pfAdmin+'%',rnd(regularPf*c.pfAdmin/100)],
  ['Employer ESI',covered?cash(regularWage)+' × '+c.esiEmployer+'%':'Coverage excluded',regularEsi],
  [budgetModes.includes(bonusMode)&&fixedBonusOverride==null?'Company bonus budget':'Bonus provision',bonusBasis,c.separateMonthlyBonusOverride?fixedBonus:bonus],
  ['Employer welfare fund',e.lwf?cash(c.lwfEmployer)+' × 2 ÷ 12':'Fund disabled',erLwf],
  [e.gratuity?'Gratuity provision (estimated)':'Gratuity provision (excluded)',e.gratuity?'Estimated gratuity on '+cash(regularWage)+' fixed statutory wages after exclusions and any add-back'+' × '+c.gratuityDays+' ÷ '+c.gratuityDivisor+' ÷ 12':'Excluded from CTC estimate; statutory entitlement unaffected',e.gratuity?regularWage*c.gratuityDays/c.gratuityDivisor/12:0]
 ];
 const fixedCtc=leave+total(ctcParts.map(([, , amount])=>amount));
 const agency=agencyAmount(e,gross);
 const feeGst=rnd(agencyConfigured(e)?(gross+erPf+edli+admin+erEsi+(lwf?c.lwfEmployer:0)+p.reimburse+bonus+gratuity-p.bonusCash+agency)*c.gst/100*(1-c.gstRecovery/100):0);
 const company=rnd(ctc+agency+feeGst+e.relief+p.reimburse+p.oneOff);
 return {gratuityIncluded:!!e.gratuity,pfOff:guarded&&e.pf==='Excluded',pfExclusionRejected,esiExclusionRejected,esiOverrideRejected,pfCap:c.pfCap,guarded,pfStatus:e.pf==='Excluded'?'Verified exclusion (subject to evidence)':e.pf==='Full'?'Full eligible wages':'Capped at '+whole.format(c.pfCap),leave,leaveAnnual,leaveDays,modern,verifiedConveyance,excludedFixed,covered,esiStatus,esiCap:c.esiCap,esiWage:ew,esiDays,esiDailyExempt:c.esiDailyExempt,esiDailyExempted:covered&&esiDays>0&&ew<=c.esiDailyExempt*esiDays,responsibilityEarned:earned[4],bonusMode,annualBonus,bonusBudgetBase,bonusBudgetLabel,bonusWage,bonusCeiling:Math.max(applicableMin,c.bonusFloor),bonusEligible:regularWage<=c.bonusLimit,fixed,grossFixed,grossEarned,fixedIncluded,exclusionThreshold:c.excludedShare,regularWage,statutoryWage,gross,incentive,ot,pf,pfWage:pfBase(statutoryWage),erPf,edli,admin,esi,erEsi,pt,lwf,take,ctc,ctcParts,fixedCtc:rnd(fixedCtc),annual:rnd(fixedCtc*12),company,companyWithoutAgency:rnd(company-agency-feeGst),agencyMode:agencyMode(e),agencyRate:agencyMode(e)==='Percentage'?(e.agencyFee||0):0,bonus,gratuity,erCosts,agency,feeGst,cash:rnd(take+p.reimburse),warnings:[esiOverrideRejected?'ESI override would reduce the modelled statutory wage; the modelled wage has been retained. Review with payroll compliance before changing it.':'',pfExclusionRejected?'PF exclusion not permitted on the supplied facts; capped statutory contribution has been calculated.':'',esiExclusionRejected?'ESI exclusion conflicts with eligibility or continuing coverage; statutory ESI has been calculated.':'',guarded&&m==='2026-09'?'PF wage ceiling changed on 17 September 2026; verify transitional payroll with EPFO.':'',annualBonus==null&&['Pending review','Enter annual provision'].includes(bonusMode)?'Bonus provision is pending review. Confirm before finalising payroll.':'',zoneAWages.slice(1).some(rate=>rate.option===e.wageStructure)?'Zone A reference rate selected. Verify the wage schedule for this employee’s role.':'',datedWageFloorExpired(e,m,c)?'This wage preset is outside its effective period. Set the rates for this payroll month.':'',fixedIncluded<applicableMin?'Check the entered minimum wage against included fixed wages.':'',c.auditVersion===12&&employeeWageFloor(e,c)>0&&fixed[0]<employeeWageFloor(e,c)?'Basic Pay is below the selected wage floor; adjust the employee profile.':'',c.auditVersion!==12&&modern&&fixed[5]>0&&!verifiedConveyance?'Conveyance is included in statutory wages until its exclusion is verified.':'',c.auditVersion===12&&bonusMode==='Not applicable'&&regularWage<=c.bonusLimit?'Bonus marked not applicable; confirm statutory eligibility before payroll.':'',modern&&e.esi==='Excluded'&&regularWage<=c.esiCap?'ESI manually excluded despite wages within the ceiling. Confirm lawful exclusion before payroll.':'',modern&&e.esi==='Covered'&&regularWage>c.esiCap&&!continued?'ESI retained above the entry ceiling. Confirm contribution-period continuation or other lawful coverage.':'',modern&&covered&&ew>0&&p.esiDays<=0?'Enter the correct ESI wage days to determine the daily-wage exemption.':'',modern&&p.responsibilityDays!=null&&p.responsibilityDays>p.paid?'Responsibility days cannot exceed paid days. Review before saving.':'',pf+esi+pt+lwf+p.tds+p.deductions>statutoryWage/2?'Review deductions against the modeled wage limit.':'',take<0?'Take-home is negative. Review payroll inputs.':''].filter(Boolean)};
}
function seed(){
 const month=isoMonth();
 const employee={...employeeDefaults,esi:'Covered',id:'demo',code:'DEMO',name:'Sample employee',store:'SL',role:'Store executive',gross:18920,agencyFee:6,relief:1600,kind:'Sample'};
 const inputs={...monthlyDefaults(month),esiDays:Math.min(26,days(month)),ot:15,awards:[150,400,175,300,0]};
 return {version:1,config:snapshot(defaultConfig),people:[employee],records:[{id:'demo',month,employee:{...employee,basic:13420,gross:undefined},inputs,config:{...snapshot(defaultConfig),rates:[...oldDefaultRates],allowanceSplitVersion:undefined,allowancePercentages:undefined,auditVersion:undefined},updated:null}]};
}
const models=[['minWage','Fallback monthly wage benchmark (₹) (profiles without a verified rate)',1],['otHours','Normal monthly hours for OT',1],['otMultiplier','Overtime multiplier',2],['pfCap','PF contribution wage ceiling (₹)',1],['pfEmployee','Employee PF (%)',0,100],['pfEmployer','Employer PF (%)',0,99],['edli','EDLI (%)',0,100],['pfAdmin','PF administration (%)',0,100],['esiCap','ESI entry ceiling (₹)',1],['esiEmployee','Employee ESI (%)',0,100],['esiEmployer','Employer ESI (%)',0,100],['esiDailyExempt','ESI daily exemption benchmark (₹)',0],['excludedShare','Wage exclusion threshold (%)',0,100],['bonusLimit','Bonus eligibility benchmark (₹)',1],['bonusFloor','Bonus calculation benchmark (₹)',1],['bonusRate','Bonus provision rate (%)',0,100],['gratuityDays','Long-term service days per year',0],['gratuityDivisor','Long-term service wage divisor',1],['lwfEmployee','Employee LWF per half-year (₹)',0],['lwfEmployer','Employer LWF per half-year (₹)',0],['gst','Agency GST (%)',0,100],['gstRecovery','Recoverable share of GST (%)',0,100]];
let storageIssue='',loadedRaw=null,unreadableSavedRaw=null;
let state;
const emptyState=()=>({version:1,config:snapshot(defaultConfig),people:[],records:[]});
try{
 loadedRaw=localStorage.getItem(KEY);
 state=loadedRaw===null?emptyState():applyAllowanceStructure(validateBackup(JSON.parse(loadedRaw)));
}catch{
 state=emptyState();unreadableSavedRaw=loadedRaw;
 storageIssue=loadedRaw!==null?'Saved payroll exists but could not be read. Your original data is preserved. Download the recovery file in Settings before restoring.':'Browser storage could not be accessed. Saving is blocked; use the original browser or a private backup.';
}
let activeMonth=isoMonth(), view='salary', selected='', query='';
const app=document.querySelector('#app'), status=document.querySelector('#status');
function say(message){status.textContent=message}
if(storageIssue)say(storageIssue);
function commit(next){
 try{
  if(localStorage.getItem(KEY)!==loadedRaw){storageIssue='Payroll changed in another tab. Save a backup of this tab and the browser copy in Settings, then reload before continuing.';say(storageIssue);return false;}
  const raw=JSON.stringify(next);
  try{validateBackup(JSON.parse(raw));}catch{say('This change cannot be saved because the payroll data failed validation. Your previous saved data is unchanged.');return false;}
  localStorage.setItem(KEY,raw);
  if(localStorage.getItem(KEY)!==raw)throw new Error('Storage verification failed');
  loadedRaw=raw;unreadableSavedRaw=null;state=next;return true;
 }catch{say('This browser could not save the change. Keep a private backup and check browser storage before continuing.');return false}
}
globalThis.addEventListener?.('storage',ev=>{
 if((ev.key===KEY||ev.key===null)&&ev.newValue!==loadedRaw){
  storageIssue='Payroll changed in another tab. Save a backup of this tab and the browser copy in Settings, then reload before continuing.';say(storageIssue);
 }
});
function navigate(next){view=next;selected='';say(storageIssue);render();}
document.querySelector('nav').onclick=ev=>{if(ev.target.dataset.view)navigate(ev.target.dataset.view)};
const button=(action,text,cls='',id='')=>'<button type="button" data-action="'+action+'" data-id="'+html(id)+'" class="'+cls+'">'+text+'</button>';
const field=(name,label,value,{type='number',min=0,max='',step='0.01',required=true,cls=''}={})=>'<label class="'+cls+'">'+label+'<input name="'+name+'" type="'+type+'" value="'+html(value??'')+'" '+(type==='number'?'min="'+min+'" max="'+max+'" step="'+step+'"':'maxlength="100"')+(required?' required':'')+'></label>';
const select=(name,label,items,value,display=x=>x)=>'<label>'+label+'<select name="'+name+'">'+items.map(x=>'<option value="'+html(x)+'"'+(x===value?' selected':'')+'>'+html(display(x))+'</option>').join('')+'</select></label>';
const check=(name,label,value)=>'<label><input type="checkbox" name="'+name+'"'+(value?' checked':'')+'> '+label+'</label>';
const metric=(label,value)=>'<div class="metric"><small>'+label+'</small><strong>'+cash(value)+'</strong></div>';
const line=(label,value)=>'<div><dt>'+label+'</dt><dd>'+cash(value)+'</dd></div>';
function takeHomeBreakdown(x,p,c,compact=false){
 const deductions=rnd(x.pf+x.esi+x.pt+x.lwf+p.tds+p.deductions);
 const pfLabel='Employee PF'+(x.pfWage?' ('+cash(x.pfWage)+' × '+c.pfEmployee+'%)':'');
 return '<section><h3>Take-home pay</h3><dl>'+
 (!compact||x.grossEarned!==x.gross?line('Earned fixed salary',x.grossEarned):'')+
 (x.incentive?line('Incentives',x.incentive):'')+(x.ot?line('Overtime',x.ot):'')+
 (p.other?line('Other earnings',p.other):'')+(p.bonusCash?line('Statutory bonus paid',p.bonusCash):'')+
 line('Gross cash earnings',x.gross)+
 (x.pfOff?'<div><dt>PF status</dt><dd>OFF · verified exclusion</dd></div>':line(pfLabel,x.pf))+line('Employee ESI',x.esi)+line('Professional tax',x.pt)+
 (!compact||x.lwf?line('Welfare fund',x.lwf):'')+
 (!compact||p.tds?line('TDS',p.tds):'')+(!compact||p.deductions?line('Other deductions',p.deductions):'')+
 line('<strong>Total deductions</strong>',deductions)+
 line('<strong>Net take-home</strong>',x.take)+
 (p.reimburse?line('Reimbursements',p.reimburse)+line('<strong>Total cash payable</strong>',x.cash):'')+'</dl>'+
 (compact?'':esiBreakdown(x,c))+'</section>';
}
function esiBreakdown(x,c,compact=false){
 return '<section class="esi-section"><h3>ESI coverage &amp; contribution</h3>'+
 '<p class="esi-status"><strong>'+html(x.esiStatus)+'</strong><br><small>Entry ceiling '+cash(x.esiCap)+'</small></p><dl>'+
 line('Statutory wage for eligibility',rnd(x.regularWage))+
 line('Contribution wage'+(x.covered&&Math.abs(x.esiWage-x.statutoryWage)>.01?' (override)':''),x.esiWage)+
 line('Employee · '+c.esiEmployee+'%',x.esi)+line('Employer · '+c.esiEmployer+'%',x.erEsi)+'</dl>'+
 (x.esiDailyExempted?'<small>Employee daily-wage exemption applies; employer share remains payable.</small>':'')+
 (compact?'<small>Coverage is based on statutory wages, not gross.</small>':'<p class="muted">Eligibility uses statutory wages, not gross pay. Confirm continued coverage for the rest of the contribution period if wages rise above the ceiling.</p>')+'</section>';
}
const fixedCtcSubtotal='Fixed CTC before gratuity';
const finalFixedCtc='Final Fixed CTC';
function fixedCtcRows(x){
 const components=x.ctcParts.slice(0,-1).filter(([label])=>!x.pfOff||!['Employer PF (including EPS)','EDLI','PF administration'].includes(label));
 const subtotal=total(components.map(([, , amount])=>amount));
 return [...components,
  [fixedCtcSubtotal,'Gross pay, employer contributions and bonus provision',subtotal],
  ['Leave provision','Fixed monthly gross ÷ 26 × '+x.leaveDays+' days ÷ 12',x.leave,x.leaveAnnual],
  ['Total including leave before gratuity','Fixed CTC before gratuity + leave provision',subtotal+x.leave],
  x.ctcParts.at(-1),
  [finalFixedCtc,x.gratuityIncluded?'Total including leave plus gratuity provision':'Total including leave; gratuity provision excluded',x.fixedCtc,x.annual]];
}
function reportCtcRows(x){
 if(x.gratuityIncluded)return fixedCtcRows(x);
 const rows=fixedCtcRows(x).filter(([label])=>!label.startsWith('Gratuity provision')&&label!=='Total including leave before gratuity');
 return rows.map(([label,basis,...rest])=>label===fixedCtcSubtotal?['Fixed CTC before leave','Gross pay, employer contributions and bonus provision',...rest]:label===finalFixedCtc?[finalFixedCtc,'Fixed CTC plus leave provision',...rest]:[label,basis,...rest]);
}
function ctcBreakdown(x){
 const rows=fixedCtcRows(x);
 const wageDetails='<details><summary>Fixed wage basis and HRA treatment</summary><p>'+(x.guarded?'Basic Pay is included in the wage base. Genuine HRA is initially excluded.':'Historical salary components are treated according to the saved salary structure; qualifying exclusions are initially excluded.')+' Final gratuity uses eligible last-drawn wages. The model applies the '+x.exclusionThreshold+'% exclusion test before calculating the final wage base.</p><dl>'+
 line('Fixed gross salary',x.grossFixed)+line('HRA initially excluded',x.fixed[2])+(x.verifiedConveyance?line('Qualifying conveyance initially excluded',x.fixed[5]):'')+line('Included wages before add-back',x.fixedIncluded)+line('Excess exclusions added back',rnd(x.regularWage-x.fixedIncluded))+line('<strong>Modelled fixed wages</strong>',x.regularWage)+'</dl></details>';
 return '<section><h3>Monthly &amp; annual CTC</h3><div class="table"><table class="salary-breakdown"><thead><tr><th scope="col">Component and monthly calculation</th><th scope="col" class="num">Monthly</th><th scope="col" class="num">Yearly</th></tr></thead><tbody>'+
 rows.map(([name,basis,monthly,yearly])=>'<tr'+([fixedCtcSubtotal,'Total including leave before gratuity',finalFixedCtc].includes(name)?' style="font-weight:700;background:#eef3ed"':'')+'><th scope="row">'+name+'<br><small>'+basis+'</small></th><td class="num">'+cash(rnd(monthly))+'</td><td class="num">'+cash(yearly??rnd(monthly*12))+'</td></tr>').join('')+
 '</tbody></table></div>'+wageDetails+'<small>Annual CTC uses unrounded monthly provisions. Agency costs are separate.</small></section>';
}
function salaryBreakdown(parts,gross,format=whole.format){
 const rows=[0,2,5,6,4,1,3,7].filter(i=>i===0||parts[i]!==0).map(i=>[i===0?'Basic Pay':allowances[i-1],parts[i]]);
 rows.push(['Fixed monthly gross',gross]);
 return '<div class="table"><table class="salary-breakdown"><thead><tr><th scope="col">Salary component</th><th scope="col" class="num">Amount</th><th scope="col" class="num">% of gross</th></tr></thead><tbody>'+
 rows.map(([label,value],i)=>{
  const tag=i===rows.length-1?'strong':'span';
  const share=gross>0?(value/gross*100).toFixed(2)+'%':'—';
  return '<tr><th scope="row"><'+tag+'>'+label+'</'+tag+'></th><td class="num">'+format(value)+'</td><td class="num">'+share+'</td></tr>';
 }).join('')+'</tbody></table></div>';
}
const badge=e=>e.kind==='Sample'?'<span class="tag sample">Sample</span>':'';
const record=(id,m=activeMonth)=>state.records.find(x=>x.id===id&&x.month===m);
function render(){
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.view===(view==='payroll'?'register':view==='employee'?'people':view))));
 if(view==='register')registerView();
 else if(view==='people')peopleView();
 else if(['employee','salary','ctc'].includes(view))employeeView();
 else if(view==='payroll')payrollView();
 else settingsView();
}
function registerView(){
 const records=state.records.filter(r=>r.month===activeMonth);
 const actual=records.filter(r=>r.employee.kind!=='Sample').map(r=>calculate(r.employee,r.inputs,r.config,r.month));
 const rows=records.filter(r=>[r.employee.name,r.employee.code,r.employee.store].join(' ').toLowerCase().includes(query.toLowerCase()));
 app.innerHTML='<div class="bar"><div><h1>Monthly payroll</h1><div class="muted">Saved records for '+html(monthText(activeMonth))+'</div></div><label>Payroll month<input id="month" type="month" value="'+activeMonth+'"></label></div>'+
 '<div class="cards">'+metric('Total take-home',total(actual.map(r=>r.take)))+metric('Total company cost',total(actual.map(r=>r.company)))+'<div class="metric"><small>Employee records saved</small><strong>'+actual.length+'</strong></div></div>'+
 '<article><div class="bar"><h2>Payroll records</h2><div class="actions">'+button('newPayroll','+ Run payroll','primary')+button('printRegister','Print')+button('csv','Excel (CSV)')+'</div></div>'+
 '<label class="no-print">Find a saved record<input id="search" type="search" placeholder="Name, code or store" value="'+html(query)+'"></label><div class="table" id="recordTable">'+recordTable(rows)+'</div></article>'+
 '<p class="muted">Sample records are excluded from totals and reports. Keep a private backup in Settings.</p>';
}
function recordTable(rows,includeAgency=true,showAgencyDetail=false){
 return rows.length?'<table><thead><tr><th>Employee</th><th>Store</th><th>Status</th><th class="num">Gross</th><th class="num">Take-home</th>'+(showAgencyDetail?'<th class="num">Agency cost</th>':'')+'<th class="num">Company cost</th><th class="no-print"></th></tr></thead><tbody>'+rows.map(r=>{
 const x=calculate(r.employee,r.inputs,r.config,r.month);
 return '<tr><td>'+html(r.employee.name)+' '+badge(r.employee)+'<br><small>'+html(r.employee.code)+'</small></td><td>'+html(r.employee.store)+'</td><td>'+((r.inputs.reviewed&&!x.warnings.length&&r.employee.kind!=='Sample')?'Reviewed':'Draft')+'</td><td class="num">'+cash(x.gross)+'</td><td class="num">'+cash(x.take)+'</td>'+(showAgencyDetail?'<td class="num">'+cash(x.agency+x.feeGst)+'</td>':'')+'<td class="num">'+cash(includeAgency?x.company:x.companyWithoutAgency)+'</td><td class="no-print">'+button('editPayroll','Open','',r.id)+'</td></tr>';
 }).join('')+'</tbody></table>':'<p class="muted">No matching payroll records for this month.</p>';
}
function peopleView(){
 app.innerHTML='<div class="bar"><div><h1>Employees</h1><div class="muted">'+(storageIssue?'Saved records cannot currently be displayed.':state.people.filter(e=>e.kind!=='Sample').length+' saved employee profile(s) · this browser only')+'</div></div>'+button('addEmployee','+ Add employee','primary')+'</div><article class="table">'+
 (state.people.length?'<table><thead><tr><th>Name</th><th>Employee code</th><th>Store</th><th>Role</th><th class="num">Monthly gross</th><th></th></tr></thead><tbody>'+state.people.map(e=>'<tr><td>'+html(e.name)+' '+badge(e)+'</td><td>'+html(e.code)+'</td><td>'+html(e.store)+'</td><td>'+html(e.role)+'</td><td class="num">'+whole.format(fixedGross(e,state.config))+'</td><td><div class="actions">'+button('editEmployee','Edit','',e.id)+button('editPayroll','Payroll','',e.id)+button('deleteEmployee','Delete','danger',e.id)+'</div></td></tr>').join('')+'</tbody></table>':'<p>'+(storageIssue?'Your saved payroll needs recovery. Open Settings &amp; backup.':'No employee profiles are saved in this browser. Add an employee or restore a private backup from the original browser.')+'</p>')+'</article>'+
 '<dialog id="employeeDeleteDialog" aria-labelledby="deleteTitle"></dialog>';
}
function openEmployeeDelete(id){
 const e=state.people.find(x=>x.id===id);if(!e)return;
 const count=state.records.filter(r=>r.id===id).length;
 const dialog=document.querySelector('#employeeDeleteDialog');
 dialog.innerHTML='<h2 id="deleteTitle">Delete employee permanently?</h2><p><strong>'+html(e.name)+'</strong> · '+html(e.code)+'</p>'+
  (count?'<p>This employee has '+count+' saved payroll record'+(count===1?'':'s')+'. You can keep those records as historical payroll or permanently delete them too. The employee profile will be removed either way.</p>':'<p>This employee has no saved payroll records. Deleting removes the profile permanently.</p>')+
  '<p class="muted">This cannot be undone unless you have a backup.</p>'+
  '<div class="actions">'+button('cancelEmployeeDelete','Cancel')+button('backup','Download backup')+
  button('confirmEmployeeDelete',count?'Delete employee only':'Delete employee','danger',id)+
  (count?button('confirmEmployeeAndPayrollDelete','Delete employee & payroll','danger',id):'')+'</div>';
 dialog.showModal();
}
function deleteEmployee(id,removePayroll=false){
 if(storageIssue){say(storageIssue);return false;}
 const e=state.people.find(x=>x.id===id);if(!e)return false;
 const count=state.records.filter(r=>r.id===id).length;
 if(removePayroll&&count&&!confirm('Permanently delete '+e.name+' ('+e.code+') and all '+count+' saved payroll records? This also removes these records from monthly totals, print reports and exports.'))return false;
 const next=snapshot(state);
 next.people=next.people.filter(x=>x.id!==id);
 if(removePayroll)next.records=next.records.filter(r=>r.id!==id);
 if(!commit(next))return false;
 navigate('people');
 say(removePayroll?'Employee and '+count+' payroll record'+(count===1?'':'s')+' deleted.':count?'Employee deleted. '+count+' historical payroll record'+(count===1?' is':'s are')+' retained.':'Employee deleted.');
 return true;
}
function companyCostRows(x,e,p,payroll=false){
 const other=rnd((e.relief||0)+(p?.reimburse||0)+(p?.oneOff||0));
 const base=payroll?x.ctc:x.fixedCtc;
 const rows=[[payroll?'Employee CTC this month':'Employee fixed CTC','',base],['Agency service fee',x.agencyMode==='Fixed'?'Fixed monthly fee':x.agencyMode==='Percentage'?x.agencyRate+'% of gross earnings':'No agency fee',x.agency],['Unrecoverable agency GST','Net cost after configured GST recovery',x.feeGst]];
 if(other)rows.push(['Other company costs','Backup staffing / reimbursements / one-time costs',other]);
 rows.push(['Total company cost',payroll?'This month':'Full-month estimate',rnd(base+x.agency+x.feeGst+other)]);return rows;
}
function companyCostCard(x,e,p,payroll=false){
 const rows=companyCostRows(x,e,p,payroll).filter(([label,,value])=>value!==0||label==='Total company cost'||label.startsWith('Employee'));
 return '<article class="result-card company-cost-card"><h3>Company cost <small>Internal estimate</small></h3><dl>'+rows.map(([label,basis,value],i)=>line(i===rows.length-1?'<strong>'+label+'</strong>':label,value)).join('')+'</dl><small>Agency cost is not part of employee CTC. GST assumes the configured invoice and recovery treatment; check the actual agency invoice.</small></article>';
}
function employeeView(){
 const e=state.people.find(x=>x.id===selected)||{...employeeDefaults,bonusMode:companyGrossBonus,salaryPolicy:'hra-only',hraApplicable:true};
 const calculator=view==='salary'||view==='ctc',initialMode=view==='ctc'?'Monthly CTC':'Monthly gross';
 const details=field('name','Employee name',e.name,{type:'text',required:!calculator})+
  field('code','Employee code',e.code,{type:'text',required:!calculator})+
  field('store','Store / location',e.store,{type:'text',required:false})+
  field('role','Role',e.role,{type:'text',required:false});
 const salary=select('salaryMode','Calculate from',Object.keys(salaryEntryModes),initialMode)+
  field('gross','<span id="salaryAmountLabel">Monthly gross (₹)</span>',e.id?Math.round(fixedGross(e,state.config)):calculator?25000:'',{min:1,max:100000000,step:1,cls:'basic'});
 const selectedStructure=e.wageStructure===legacyZoneA?zoneAWages[0].option:e.wageStructure??percentageSplit;
 const availableStructures=selectedStructure===retiredZoneB?[...wageStructures,retiredZoneB]:wageStructures;
 const structure=select('wageStructure','Minimum Basic Pay rate',availableStructures,selectedStructure,option=>
  option===percentageSplit?'Automatic wage-tested Basic':Object.hasOwn(wbWageFloors,option)?option.replace(' · Jul–Dec 2026','')+' · '+whole.format(employeeWageFloor({wageStructure:option},state.config))+'/month':option)+
  field('customFloor','Verified minimum monthly rate (₹)',e.customFloor,{min:1,max:100000000,step:1,required:false});
 const hraOnly=true;
 const priorPolicy=Boolean(e.id&&e.salaryPolicy!=='hra-only');
 const allowanceInput='<input type="hidden" name="salaryPolicy" value="hra-only">'+
  '<div id="standardAllowances">'+check('hraApplicable','Genuine HRA is part of the salary',e.hraApplicable!==false)+
  '<label>HRA (balance)<input id="standardHra" readonly type="number"></label>'+
  '<small>Basic is the higher of the verified minimum and the conservative wage-test target. HRA must be genuine.</small>'+
  (priorPolicy?'<p class="notice compact-notice">Proposed Basic + HRA revision. Your previous salary structure remains saved until you confirm the agreed prospective revision. Existing monthly payroll records remain unchanged.</p>':'')+
  '</div>';
 const bonus=select('bonusMode','Annual bonus basis',bonusChoices,bonusSelection(e),v=>({
  [companyGrossBonus]:'One month of statutory wage estimate',[basicBudgetBonus]:'One month of Basic Pay',[grossBudgetBonus]:'One month of Gross Salary',
  'Use configured rate':'Configured statutory rate','Enter annual provision':'Enter annual amount','Not applicable':'Not included','Pending review':'Pending review'})[v]??v)+
  field('bonusAnnual','Confirmed annual bonus (₹)',e.bonusAnnual,{required:false});
 const mandatoryCoverage='<fieldset class="pf-switch"><legend>Provident fund (PF)</legend><div class="pf-options">'+
  [['Capped','PF ON','Capped'],['Full','PF ON','Full wages'],['Excluded','PF OFF','Eligible only']].map(([v,title,detail])=>
   '<label class="pf-option"><input type="radio" name="pf" value="'+v+'"'+(v===e.pf?' checked':'')+(v==='Excluded'?' id="pfOffChoice"':'')+'><span><strong>'+title+'</strong><small>'+detail+'</small></span></label>').join('')+
  '</div><p id="pfEligibilityNote" class="pf-status" role="status" aria-live="polite"></p></fieldset>'+
  '<div id="pfProof"'+(e.pf==='Excluded'&&hraOnly?'':' hidden')+'>'+
  check('pfExclusionVerified','Verified: no prior/current PF membership, joining wages above applicable ceiling, and no later mandatory coverage',e.pfExclusionVerified===true)+
  '<small>Eligibility confirmed. Uncheck to turn PF back on. Retain the membership and joining-wage verification.</small></div>'+
  select('esi','ESI coverage',['Auto','Covered','Excluded'],e.esi,mode=>({Auto:'Automatic · statutory wage ceiling',Covered:'Confirmed covered / continuing',Excluded:'Verified excluded'})[mode]);
 const benefits=[['pt','Professional tax'],['lwf','Labour welfare fund']].map(([k,l])=>check(k,l,e[k])).join('');
 const agencyInput=select('agencyMode','Agency fee basis',agencyModes,agencyMode(e),v=>({None:'No agency fee',Percentage:'Percentage of gross earnings',Fixed:'Fixed monthly fee (₹)'})[v])+
  '<div id="agencyFeeValue"'+(agencyMode(e)==='Percentage'?'':' hidden')+'>'+field('agencyFee','Agency fee (%)',e.agencyFee,{max:100,required:false})+'</div>'+
  '<div id="agencyFixedValue"'+(agencyMode(e)==='Fixed'?'':' hidden')+'>'+field('agencyFixed','Agency fee (₹/month)',e.agencyFixed??0,{max:100000000,required:false})+'</div>';
 const exp=calculator?'':'<article class="input-card"><h2 class="form-heading">Employee details</h2><div class="grid employee-id">'+details+'</div></article>';
 const title=calculator?(view==='ctc'?'CTC Calculator':'Salary Calculator'):e.id?'Edit employee':'Add employee';
 app.innerHTML='<div class="employee-screen"><div class="bar screen-heading"><div><h1>'+title+'</h1>'+
  (e.id?'<small>'+html(e.name)+' · '+html(e.code)+'</small>':'')+'</div><div class="actions">'+
  (calculator?'':button('people','Back to employees'))+button('salaryPdf','PDF','primary')+button('salaryExcel','Excel')+button('printSalary','Print')+
  (calculator?'':'<button type="submit" form="employeeForm" class="primary">Save employee</button>')+'</div></div>'+
  '<div class="calculator-workspace"><form id="employeeForm" class="employee-inputs" data-last-pf-on="'+(e.pf==='Full'?'Full':'Capped')+'">'+(calculator?'<details class="input-card export-identity"><summary>Employee details for reports</summary><div class="grid employee-id">'+details+'</div></details>':exp)+
  '<article class="input-card"><h2 class="form-heading">Salary &amp; leave</h2><div class="grid salary-controls">'+salary+structure+
  '<div class="input-pair">'+field('calcMonth','Payroll month',activeMonth,{type:'month'})+
  field('leaveDays','Annual leave days',e.leaveDays??14,{min:0,max:365,step:1})+'</div></div>'+
  '<small id="basicWageNote"></small><small>Leave uses gross pay ÷ 26 × leave days.</small>'+zoneAWageTable()+'</article>'+
  '<article class="input-card"><h2 class="form-heading">Salary structure</h2><div class="allowances-controls">'+allowanceInput+'</div>'+
  '</article>'+
  '<article class="input-card agency-card"><h2 class="form-heading">Agency cost <small>Optional</small></h2><div class="grid salary-controls">'+agencyInput+'</div><details><summary>Other company costs</summary>'+field('relief','Backup staffing (₹/month)',e.relief,{required:false})+'</details><small>Agency fees are separate from employee CTC. Choose what to include when generating a report.</small></article>'+
  '<article class="input-card"><h2 class="form-heading">Bonus &amp; statutory coverage</h2><div class="grid salary-controls">'+bonus+mandatoryCoverage+'</div><div class="gratuity-choice">'+check('gratuity','Include gratuity provision in final CTC',e.gratuity)+'<small>Costing option only; statutory entitlement is unchanged.</small></div>'+
  '<details id="coverageOptions"><summary>Other payroll options</summary><div class="check-list">'+benefits+'</div>'+
  '<small>Verify statutory coverage before processing payroll.</small></details></article>'+
  '</form><div class="results-column"><div id="employeePreview" class="employee-calculations" aria-live="polite"></div><div id="pfComparison" class="comparison-panel"></div></div></div></div>';
 employeePreview();
}
function bonusComparison(x){
 const selected=x.ctcParts.find(row=>/bonus/i.test(row[0]));
 const provision=selected?rnd(selected[2]*12):0;
 const estimatedMinimum=x.bonusEligible?rnd(Math.max(100,x.bonusWage)):0;
 const minimum=x.bonusEligible?cash(estimatedMinimum):'Above configured eligibility threshold';
 return '<section><h3>Bonus eligibility check</h3><dl>'+
 line('Selected annual provision',provision)+
 '<div><dt>Estimated statutory minimum (full year)</dt><dd>'+minimum+'</dd></div></dl>'+
 (x.bonusEligible&&provision<estimatedMinimum?'<p class="muted"><strong>Review:</strong> selected provision is below the modelled annual minimum.</p>':'')+
 '<small>Verify actual service, applicable limits and statutory minimum at payout.</small></section>';
}
function restorePfOn(form){
 form.elements.pf.value=form.dataset?.lastPfOn==='Full'?'Full':'Capped';
 if(form.elements.pfExclusionVerified)form.elements.pfExclusionVerified.checked=false;
}
function handlePfChoice(form){
 const mode=form.elements.pf.value;
 if(mode!=='Excluded'){
  if(form.dataset)form.dataset.lastPfOn=mode;
  if(form.elements.pfExclusionVerified)form.elements.pfExclusionVerified.checked=false;
  return;
 }
 const proof=form.elements.pfExclusionVerified;
 if(proof?.checked)return;
 const gross=resolveSalaryGross(form),profile=employeePayProfile(form,gross||0),c=pfRulesForMonth(state.config,activeMonth);
 const eligibility=gross?pfOffEligibility(profile,c,fixedSalary(profile,c)):null;
 if(!eligibility?.eligible){restorePfOn(form);say('PF remains ON because this salary or prior membership does not allow exclusion.');return;}
 const approved=confirm('Confirm PF exclusion for this employee?\n\nI have verified the joining wages exceeded the applicable ceiling, the employee has no prior/current PF membership requiring coverage, and no later mandatory coverage applies. I have checked the prescribed declaration and membership history.\n\nOK = turn PF OFF and calculate zero PF. Cancel = keep PF ON.');
 if(approved&&proof)proof.checked=true;
 else restorePfOn(form);
}
function employeePreview(){
 const f=document.querySelector('#employeeForm');
 const mode=salaryEntryModes[f.elements.salaryMode?.value]??salaryEntryModes['Monthly gross'];
 const entered=Number(f.elements.gross.value);
 const structure=f.elements.wageStructure?.value??percentageSplit;
 const basicOption=Array.from(f.elements.salaryMode.options||[]).find(o=>o.value==='Monthly basic');
 if(basicOption)basicOption.disabled=structure!==percentageSplit;
 const custom=f.elements.customFloor;
 if(custom){custom.disabled=structure!==customWageFloor;custom.required=!custom.disabled;custom.closest('label').hidden=custom.disabled;}
 const hraOnly=true,standard=true;
 const pfProof=document.querySelector('#pfProof');if(pfProof)pfProof.hidden=f.elements.pf.value!=='Excluded';
 if(f.elements.pf.value!=='Excluded'&&f.elements.pfExclusionVerified)f.elements.pfExclusionVerified.checked=false;
 const bonusAmount=f.elements.bonusAnnual;
 if(bonusAmount){
  const show=f.elements.bonusMode?.value==='Enter annual provision';
  bonusAmount.closest('label').hidden=!show;
  bonusAmount.disabled=!show;
  bonusAmount.required=show;
 }
 const agencyBasis=f.elements.agencyMode?.value;
 if(agencyBasis){for(const [mode,key,id] of [['Percentage','agencyFee','#agencyFeeValue'],['Fixed','agencyFixed','#agencyFixedValue']]){const el=f.elements[key],wrapper=document.querySelector(id);if(el){el.disabled=agencyBasis!==mode;el.required=agencyBasis===mode;}if(wrapper)wrapper.hidden=agencyBasis!==mode;}}
 const issue=salaryStructureIssue(f),gross=resolveSalaryGross(f);
 const profile=employeePayProfile(f,gross||0);
 const previewConfig=hraOnly?pfRulesForMonth(state.config,activeMonth):state.config;
 const previewFixed=gross?fixedSalary(profile,previewConfig):null;
 const eligibility=previewFixed?pfOffEligibility(profile,previewConfig,previewFixed):null;
 const offChoice=document.querySelector('#pfOffChoice'),pfNote=document.querySelector('#pfEligibilityNote');
 // A PF OFF selection is shown only when eligibility is actually verified.
 if(profile.pf==='Excluded'&&(!eligibility?.eligible||!profile.pfExclusionVerified)){
  restorePfOn(f);
  say('PF remains ON: off requires valid wages, no recorded prior coverage and verified eligibility.');
  employeePreview();return;
 }
 if(offChoice)offChoice.disabled=!eligibility?.eligible;
 if(pfNote){
  let message;
  if(!eligibility)message='Enter a valid salary to check PF OFF eligibility.';
  else if(profile.pfPreviouslyCovered)message='PF ON required: existing PF membership or prior coverage is recorded.';
  else if(!eligibility.eligible)message='PF ON required: modelled eligible wages '+cash(eligibility.wages)+' do not exceed the '+whole.format(previewConfig.pfCap)+' ceiling.';
  else if(profile.pf==='Excluded'&&profile.pfExclusionVerified)message='PF OFF · verified exclusion selected. Employee PF, employer PF, EDLI and PF administration are zero.';
  else message='PF OFF available for verified exclusions: modelled eligible wages exceed '+whole.format(previewConfig.pfCap)+'. Select OFF to confirm eligibility.';
  pfNote.textContent=message;
 }
 const basicWageNote=document.querySelector('#basicWageNote');
 if(basicWageNote){const floor=employeeWageFloor(profile,previewConfig)||previewConfig.minWage;basicWageNote.textContent=previewFixed&&hraOnly&&profile.hraApplicable!==false?('Minimum '+whole.format(floor)+' · Modelled Basic '+whole.format(previewFixed[0])+'. '+(previewFixed[0]>floor?(profile.pf==='Excluded'?'Basic retains the conservative wage-test benchmark; actual PF contributions are zero.':'Includes employer PF and a conservative bonus reserve of '+whole.format(hraOnlyBonusReserve(profile,previewConfig))+' for the wage test; the minimum is not a fixed Basic.'):'The minimum rate already meets the modelled wage test.')):previewFixed&&hraOnly?'No genuine HRA selected; Basic equals gross.':'Selected rates are minimum wage benchmarks.';}
 const hra=document.querySelector('#standardHra');
 if(hra)hra.value=previewFixed?String(previewFixed[2]):'';
 document.querySelector('#salaryAmountLabel').textContent=mode.label;
 const estimate=renderPfComparison(f,gross);
 const preview=document.querySelector('#employeePreview');
 if(!estimate){
  const floor=minimumGross(profile,state.config);
  const message=issue||(entered>0&&(mode.key||mode.fromBasic)?'Target cannot be achieved with this salary structure. Review the amount or wage floor.':entered>0?'Enter at least '+cash(floor)+' gross for these fixed allowances and the selected wage floor.':'Enter a salary amount to see the calculation.');
  preview.innerHTML='<div class="result-card empty-result"><h2>Salary calculation</h2><p role="alert">'+html(message)+'</p></div>';
  return;
 }
 const standardNote=estimate.pfOff?'<p class="target-note"><strong>PF OFF — verified exclusion.</strong> No employee or employer PF contribution.</p>':standard?'<p class="target-note">PF wage: <strong>'+cash(estimate.pfWage)+'</strong> · Basic Pay: <strong>'+cash(estimate.fixed[0])+'</strong>. '+(Math.abs(estimate.pfWage-estimate.fixed[0])<.01?'Equal for this fixed salary.':'Coverage, ceiling or wage adjustments affect PF.')+(hraOnly?' '+html(estimate.pfStatus)+'.':'')+'</p>':'';
 const targetNote=mode.key?'<p class="target-note">Requested '+mode.name+' <strong>'+cash(entered)+'</strong> · Calculated <strong>'+cash(estimate[mode.key])+'</strong></p>':'';
 const warnings=estimate.warnings.length?'<div class="notice compact-notice" role="status"><strong>Review before payroll</strong><ul>'+estimate.warnings.map(w=>'<li>'+html(w)+'</li>').join('')+'</ul></div>':'';
 const extraCost=agencyConfigured(profile)||profile.relief>0?companyCostCard(estimate,profile,estimateInputs(profile,state.config,activeMonth),false):'';
 preview.innerHTML='<div class="cards result-metrics">'+metric('Fixed monthly gross',gross)+metric('Estimated take-home',estimate.take)+
  metric('Final monthly fixed CTC',estimate.fixedCtc)+metric('Final yearly fixed CTC',estimate.annual)+'</div>'+(estimate.pfOff?'<p class="pf-off-banner" role="status"><strong>PF OFF — ₹0 deducted and ₹0 employer PF cost.</strong> PF contribution rows are excluded from this calculation.</p>':'')+targetNote+warnings+
  '<div class="calc-columns"><article class="result-card"><h3>Fixed salary breakup</h3>'+salaryBreakdown(estimate.fixed,gross)+'</article>'+
  '<article class="result-card">'+takeHomeBreakdown(estimate,monthlyDefaults(activeMonth),state.config,true)+'</article></div>'+
  '<article class="result-card ctc-card">'+ctcBreakdown(estimate)+'</article>'+extraCost+
  '<details class="result-card audit-details"><summary>Statutory wage, ESI &amp; bonus checks</summary>'+standardNote+'<div class="calc-columns"><section>'+esiBreakdown(estimate,state.config,true)+'</section><section>'+bonusComparison(estimate)+'</section></div></details>';
}
function employeePayProfile(form,gross){
 const get=(key,fallback)=>form.elements[key]?.value??fallback;
 const profile={...employeeDefaults,gross,leaveDays:Number(get('leaveDays',14)),pf:get('pf','Capped'),esi:get('esi','Auto'),agencyFee:Number(get('agencyFee',0)),agencyFixed:Number(get('agencyFixed',0)),agencyMode:get('agencyMode',Number(get('agencyFee',0))>0?'Percentage':'None'),relief:Number(get('relief',0))};
 if(profile.agencyMode!=='Percentage')profile.agencyFee=0;
 if(profile.agencyMode!=='Fixed')profile.agencyFixed=0;
 for(const key of ['pt','lwf','gratuity'])profile[key]=form.elements[key]?.checked??employeeDefaults[key];
 profile.salaryPolicy='hra-only';
 profile.hraApplicable=form.elements.hraApplicable?.checked??true;
 profile.allowanceAmounts={hra:null,conveyance:0,meal:0,responsibility:0,responsibilityEnabled:false,conveyanceVerified:false};
 profile.pfExclusionVerified=profile.pf==='Excluded'&&(form.elements.pfExclusionVerified?.checked??false);
 const old=state.people.find(x=>x.id===selected);
 profile.pfPreviouslyCovered=!!(old?.pfPreviouslyCovered||old&&old.pf!=='Excluded'||old&&hasPriorPf(old.id));
 profile.esiContinueForEstimate=!!(old&&state.records.some(r=>r.id===old.id&&r.month<activeMonth&&contributionPeriod(r.month)===contributionPeriod(activeMonth)&&calculate(r.employee,r.inputs,r.config,r.month).covered));
 return {...profile,...readBonusChoice(form),wageStructure:get('wageStructure',percentageSplit),customFloor:get('wageStructure',percentageSplit)===customWageFloor?Number(get('customFloor',0)):0};
}
const salaryEntryModes={
 'Monthly gross':{label:'Monthly Gross Salary (₹)'},
 'Monthly basic':{label:'Monthly Basic Salary (₹)',fromBasic:true},
 'Target monthly take-home':{label:'Target Monthly Take-home (₹)',name:'monthly take-home',key:'take'},
 'Monthly CTC':{label:'Final Monthly Fixed CTC (₹)',name:'monthly CTC',key:'fixedCtc'},
 'Yearly CTC':{label:'Final Yearly Fixed CTC (₹)',name:'yearly CTC',key:'annual'}
};
function estimateInputs(profile,config,month){
 const p=monthlyDefaults(month);if(profile.salaryPolicy==='hra-only'&&profile.esiContinueForEstimate)p.esiContinue=true;return p;
}
function grossForSalaryTarget(profile,target,config,month,key){
 const inputs=estimateInputs(profile,config,month),limit=100000000,floor=minimumGross(profile,config);
 if(floor>limit)return 0;
 const cache=new Map();
 const estimate=gross=>{
  if(!cache.has(gross))cache.set(gross,calculate({...profile,gross},inputs,config,month));
  return cache.get(gross);
 };
 const value=gross=>estimate(gross)[key];
 if(value(floor)>target)return 0;
 // Employers' ESI and configured statutory bonus provisions can drop at the wage ceiling.
 // PT changes at fixed-gross slabs. Solve within each band, not across a large jump.
 function wageCross(cap){
  if(estimate(floor).regularWage>cap)return floor;
  if(estimate(limit).regularWage<=cap)return limit+1;
  let lo=floor,hi=limit;
  while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(estimate(mid).regularWage>cap)hi=mid;else lo=mid;}
  return hi;
 }
 const breaks=[floor,limit+1];
 if(profile.esi==='Auto')breaks.push(wageCross(config.esiCap));
 if(key!=='take'&&bonusSelection(profile)==='Use configured rate')breaks.push(wageCross(config.bonusLimit));
 if(key==='take'&&profile.pt)breaks.push(...ptSchedule(config,month).limits.map(v=>Math.floor(v)+1));
 const sorted=[...new Set(breaks.filter(v=>v>=floor&&v<=limit+1))].sort((a,b)=>a-b);
 let best=0;
 for(let i=0;i<sorted.length-1;i++){
  const start=sorted[i],end=sorted[i+1]-1;
  if(best&&start>best+8)break;
  let lo=start,hi=end;
  if(value(start)>=target){best=best?Math.min(best,start):start;continue;}
  if(value(end)<target){
   // Check a few rupees either side of discontinuities and rounding.
   for(let g=Math.max(start,end-8);g<=end;g++)if(value(g)>=target){best=best?Math.min(best,g):g;break;}
   continue;
  }
  while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(value(mid)>=target)hi=mid;else lo=mid;}
  for(let g=Math.max(start,hi-12);g<=Math.min(end,hi+12);g++)if(value(g)>=target){best=best?Math.min(best,g):g;break;}
 }
 return best;
}
function grossForBasic(profile,target,config){
 const basic=gross=>fixedSalary({...profile,gross},config)[0];
 const limit=100000000, floor=minimumGross(profile,config);
 if(floor>limit||basic(limit)<target)return 0;
 let lo=floor,hi=limit;
 while(lo<hi){
  const mid=Math.floor((lo+hi)/2);
  if(basic(mid)<target)lo=mid+1;else hi=mid;
 }
 // Whole-rupee percentage rounding can create a small local dip.
 for(let g=Math.max(floor,lo-16);g<=Math.min(limit,lo+16);g++)if(basic(g)===target)return g;
 return 0;
}
function hasPriorPf(id){
 return state.records.some(r=>r.id===id&&calculate(r.employee,r.inputs,r.config,r.month).pfWage>0);
}
function salaryStructureIssue(form){
 const profile=employeePayProfile(form,0);
 if(form.elements.calcMonth&&!validMonth(form.elements.calcMonth.value))return 'Select a valid payroll month.';
 if(form.elements.leaveDays?.value===''||!Number.isInteger(profile.leaveDays)||profile.leaveDays<0||profile.leaveDays>365)return 'Enter annual leave days between 0 and 365 (whole days).';
 if(profile.agencyMode==='Percentage'&&(!Number.isFinite(profile.agencyFee)||profile.agencyFee<0||profile.agencyFee>100||form.elements.agencyFee?.value===''))return 'Enter an agency fee between 0 and 100%.';
 if(profile.agencyMode==='Fixed'&&(!Number.isFinite(profile.agencyFixed)||profile.agencyFixed<0||profile.agencyFixed>100000000||form.elements.agencyFixed?.value===''))return 'Enter a valid non-negative fixed monthly agency fee.';
 if(!Number.isFinite(profile.relief)||profile.relief<0)return 'Enter a valid backup staffing cost.';
 if(profile.wageStructure===percentageSplit)return '';
 const floor=employeeWageFloor(profile,state.config);
 if(!Number.isSafeInteger(floor)||floor<1||floor>100000000)return 'Enter a verified monthly minimum wage in whole rupees.';
 if(form.elements.salaryMode?.value==='Monthly basic')return 'Choose gross, take-home or CTC. Basic Pay is set by the selected wage rate.';
 return '';
}
function resolveSalaryGross(form){
 if(salaryStructureIssue(form))return 0;
 const amount=Number(form.elements.gross.value);
 const profileForRules=employeePayProfile(form,0);
 const config=profileForRules.salaryPolicy==='hra-only'?pfRulesForMonth(state.config,activeMonth):state.config;
 if(!Number.isSafeInteger(amount)||amount<1||amount>100000000)return 0;
 const mode=salaryEntryModes[form.elements.salaryMode?.value]??salaryEntryModes['Monthly gross'];
 if(mode.fromBasic)return grossForBasic(profileForRules,amount,config);
 const profile=employeePayProfile(form,0);
 const gross=mode.key?grossForSalaryTarget(profile,amount,config,activeMonth,mode.key):amount;
 return gross>=minimumGross(profile,config)&&fixedSalary({...profile,gross},config)[0]>=Math.max(1,employeeWageFloor(profile,state.config))?gross:0;
}
function renderPfComparison(form,gross){
 const panel=document.querySelector('#pfComparison');
 if(gross<1||gross>100000000){
  panel.innerHTML='<p class="muted">Enter a salary amount to compare PF amounts.</p>';
  return;
 }
 const profile=employeePayProfile(form,gross);
 const config=profile.salaryPolicy==='hra-only'?pfRulesForMonth(state.config,activeMonth):state.config;
 const modes=['Capped','Full','Excluded'];
 const selectedMode=profile.pf;
 const split=fixedSalary(profile,config);
 const inputs=estimateInputs(profile,config,activeMonth);
 const estimates=modes.map(pf=>calculate({...profile,pf},inputs,config,activeMonth,split));
 const rows=[
  ['PF contribution wage','pfWage'],['Employee PF deduction','pf'],['Employer PF incl. pension','erPf'],
  ['Employer EDLI and PF admin','pfExtras'],['Employee ESI deduction','esi'],['Employer ESI','erEsi'],
  ['Estimated take-home','take'],['Agency service fee','agency'],['Unrecoverable agency GST','feeGst'],
  ['Estimated company cost','company']
 ];
 const shown=(estimate,key)=>key==='pfExtras'?estimate.edli+estimate.admin:estimate[key];
 const [capped,full]=estimates;
 const same=capped.pf===full.pf&&capped.erPf===full.erPf;
 const message=same?'Capped and Full give the same PF contribution for this salary.':'The capped estimate reduces employer PF by '+whole.format(full.erPf-capped.erPf)+' per month compared with Full, where capping is permitted.';
 const wasOpen=panel.querySelector?.('details')?.open??false;
 panel.innerHTML='<details'+(wasOpen?' open':'')+'><summary>Compare alternative PF scenarios (not additional charges)</summary><p><strong>'+message+'</strong></p><div class="table"><table><thead><tr><th scope="col">Monthly estimate</th>'+
 modes.map(mode=>'<th scope="col" class="num">'+({Capped:'PF ON · Capped',Full:'PF ON · Full',Excluded:'PF OFF · Verified only'})[mode]+(mode===selectedMode?'<br><small>Selected</small>':'')+'</th>').join('')+
 '</tr></thead><tbody>'+rows.map(([label,key])=>'<tr><th scope="row">'+label+'</th>'+
 estimates.map(x=>'<td class="num">'+whole.format(shown(x,key))+'</td>').join('')+'</tr>').join('')+
 '</tbody></table></div><p class="muted">Same Basic Pay and fixed allowances across all PF options. Full month before overtime, incentives or TDS.</p>'+
 '<p><strong>Capped</strong> uses the lower of eligible wages and '+whole.format(config.pfCap)+'. <strong>Full</strong> uses eligible wages without that ceiling. <strong>Excluded</strong> requires a verified basis.</p>'+
 '<p>Basic Pay is one part of PF wages. Moving it into another allowance that counts as wages leaves the PF base unchanged. Check the applicable minimum wage, genuine allowance eligibility and existing PF terms before changing the salary split or PF basis.</p></details>';

 return estimates[modes.indexOf(selectedMode)]??capped;
}
function contributionPeriod(m){
 const [y,month]=m.split('-').map(Number);
 return month>=10?y+'-10':month>=4?y+'-04':(y-1)+'-10';
}
function initialPayrollInputs(e,c,m){
 const p=monthlyDefaults(m);
 if((e.esi==='Auto'||e.salaryPolicy==='hra-only')&&c.auditVersion===12){
  const previous=state.records.some(r=>r.id===e.id&&r.month<m&&contributionPeriod(r.month)===contributionPeriod(m)&&(r.inputs.reviewed||e.salaryPolicy==='hra-only')&&calculate(r.employee,r.inputs,r.config,r.month).covered);
  if(previous&&calculate(e,p,c,m).regularWage>c.esiCap)p.esiContinue=true;
 }
 return p;
}
let draft=null;
function payrollView(reset=true){
 if(reset){
  const r=record(selected);
  const e=state.people.find(x=>x.id===selected);
  if(!r&&e&&e.salaryPolicy!=='hra-only'){view='employee';render();say('Review and confirm the proposed Basic + HRA salary revision before creating new payroll. Previous saved records are unchanged.');return;}
  draft=r?snapshot(r):e?{id:e.id,month:activeMonth,employee:snapshot(e),config:snapshot(state.config),inputs:initialPayrollInputs(e,state.config,activeMonth),updated:null}:null;
  if(!r&&draft?.employee.salaryPolicy==='hra-only'&&hasPriorPf(e.id))draft.employee.pfPreviouslyCovered=true;
 }
 const historicalOnly=draft&&!state.people.some(x=>x.id===draft.id);
 const personOptions=(historicalOnly?'<option value="'+html(draft.id)+'" selected>'+html(draft.employee.name+' · '+draft.employee.code+' (deleted employee; saved record only)')+'</option>':'')+state.people.map(e=>'<option value="'+html(e.id)+'"'+(selected===e.id?' selected':'')+'>'+html(e.name+' · '+e.code)+'</option>').join('');
 const head='<div class="bar screen-heading"><div><h1>Employee payroll</h1><div class="muted">'+html(monthText(activeMonth))+'</div></div>'+'<div class="actions">'+button('register','Back to register')+(draft?button('payrollPdf','PDF','primary')+button('payrollExcel','Excel')+button('print','Print'):'')+'</div></div><label class="no-print payroll-person">Employee<select id="payPerson"><option value="">Choose an employee</option>'+personOptions+'</select></label>';
 if(!draft){app.innerHTML=head+'<article style="margin-top:14px"><p>Choose an employee to enter this month’s pay.</p>'+button('addEmployee','+ Add employee','primary')+'</article>';return;}
 const p=draft.inputs,e=draft.employee,c=draft.config;
 app.innerHTML=head+(historicalOnly?'<p class="notice">This employee profile was deleted. This is an existing historical payroll record; new payroll cannot be created for this employee.</p>':'')+'<div class="calculator-workspace payroll-workspace"><article class="input-card"><h2>'+html(e.name)+' '+badge(e)+'</h2><form id="payForm"><h3 class="form-heading">Attendance and overtime</h3><div class="grid">'+
 field('paid','Paid days out of '+days(activeMonth),p.paid,{max:days(activeMonth)})+field('ot','Verified overtime minutes',p.ot,{step:1})+
  (c.allowanceSplitVersion===3&&fixedSalary(e,c)[4]>0?field('responsibilityDays','Eligible responsibility days (blank = all paid days)',p.responsibilityDays,{max:days(activeMonth),required:false}):'')+
 '</div><details><summary>Incentives earned</summary><p class="muted">Enter verified awards. Attendance counts unapproved absences and lateness only. Use recorded quality, service and handover results.</p><div class="grid">'+
 incentiveNames.map((n,i)=>c.caps[i]||p.awards[i]?field('award'+i,n+' (₹)',p.awards[i],{max:Math.max(c.caps[i],p.awards[i])}):'').join('')+
 '</div><p class="muted">Monthly caps: '+c.caps.filter((cap,i)=>cap||p.awards[i]).map(cash).join(' / ')+' in the order shown.</p></details>'+
 '<details><summary>Other earnings, deductions and overrides</summary><div class="grid">'+
 [['esiDays','Actual ESI wage days (review for part-month pay)'],['other','Other cash earnings (₹)'],['bonusCash','Statutory bonus paid (₹)'],['tds','Salary TDS (₹)'],['deductions','Other lawful deductions (₹)'],['reimburse','Expense reimbursements (₹)'],['oneOff','One-time company cost (₹)'],['esiOverride','Verified ESI wage override (₹)'],['bonusOverride','Verified annual bonus provision (₹)']].filter(([k])=>e.esi!=='Excluded'||e.salaryPolicy==='hra-only'||!['esiDays','esiOverride'].includes(k)).map(([k,l])=>field(k,l,p[k],{required:false,max:k==='esiDays'?days(activeMonth):''})).join('')+
 '</div>'+(c.allowanceSplitVersion===3&&(e.esi!=='Excluded'||e.salaryPolicy==='hra-only')?check('esiContinue','Confirm ESI coverage continues for this contribution period',p.esiContinue):'')+'<small>Blank overrides use the payroll estimate. Confirm ESI contribution-period coverage and any incentive exclusions before filing.</small></details><details><summary>Salary and settings used for this month</summary><p>Fixed monthly gross recorded <strong>'+cash(fixedGross(e,c))+'</strong></p><p class="muted">A saved record uses the profile and settings captured when it was created.</p>'+(historicalOnly?'':button('refreshRates','Use current profile and settings','',e.id))+'</details>'+
 '<p>'+check('reviewed','Payroll inputs and coverage reviewed',p.reviewed)+'</p><div class="actions no-print"><button class="primary">Save payroll record</button></div></form></article><div id="payPreview" class="results-column"></div></div>';
 payrollPreview();
}
function readPay(){const f=document.querySelector('#payForm');const inputs={};for(const k of monthKeys){const value=f.elements[k]?.value;inputs[k]=k.endsWith('Override')?(value?Number(value):null):Number(value||0);}inputs.awards=incentiveNames.map((_,i)=>Number(f.elements['award'+i]?.value||0));inputs.reviewed=f.elements.reviewed.checked;
 if(draft.config.allowanceSplitVersion===3){
  const responsibilityDays=f.elements.responsibilityDays?.value;
  inputs.responsibilityDays=responsibilityDays==null||responsibilityDays===''?null:Number(responsibilityDays);
  inputs.esiContinue=(f.elements.esiContinue?.checked??false)||(draft.employee.salaryPolicy==='hra-only'&&initialPayrollInputs(draft.employee,draft.config,draft.month).esiContinue===true);
 }
 return inputs}
function payrollPreview(){
 const p=readPay(),e=draft.employee,c=draft.config;
 const x=calculate(e,p,c,draft.month);
 document.querySelector('#payPreview').innerHTML='<div class="cards result-metrics">'+metric('Take-home this month',x.take)+metric('Company cost this month',x.company)+metric('Final monthly fixed CTC',x.fixedCtc)+metric('Final yearly fixed CTC',x.annual)+'</div>'+
 (x.warnings.length?'<div class="notice compact-notice"><strong>Review before payroll</strong><ul>'+x.warnings.map(w=>'<li>'+html(w)+'</li>').join('')+'</ul></div>':'')+
 '<div class="calc-columns"><article class="result-card"><h3>Fixed salary breakup</h3>'+salaryBreakdown(x.fixed,x.grossFixed,e.gross===undefined?cash:whole.format)+(x.fixed[4]>0&&x.modern?'<dl>'+line('Responsibility allowance earned this month',x.responsibilityEarned)+'</dl>':'')+'</article><article class="result-card">'+takeHomeBreakdown(x,p,c,true)+'</article></div>'+
 '<article class="result-card ctc-card">'+ctcBreakdown(x)+'</article>'+companyCostCard(x,e,p,true)+
 '<details class="result-card audit-details"><summary>ESI &amp; bonus checks</summary><div class="calc-columns"><section>'+esiBreakdown(x,c,true)+'</section><section>'+bonusComparison(x)+'</section></div></details>';
}
function settingsView(){
 const c=state.config;
 const schedule=zoneASchedule(c);
 app.innerHTML='<div class="bar screen-heading"><h1>Settings &amp; backup</h1><button class="primary" type="submit" form="settingsForm">Save settings</button></div><div class="settings-workspace"><article><form id="settingsForm"><h2>Zone A monthly wage rates</h2><p class="muted">Set verified rates and the effective period. Saved payroll keeps its original rates.</p><div class="grid settings-grid">'+
 zoneAWages.map(({category},i)=>field('zoneARate'+i,category+' (₹/month)',schedule.monthly[i],{min:1,max:100000000,step:1})).join('')+
 field('zoneAFrom','Effective from',schedule.from,{type:'month'})+field('zoneAThrough','Effective through',schedule.through,{type:'month'})+
 '</div><details><summary>Monthly incentive caps</summary><div class="grid">'+incentiveNames.map((n,i)=>field('cap'+i,n+' (₹)',c.caps[i])).join('')+'</div></details>'+
 '<details><summary>Payroll assumptions and professional tax</summary><div class="notice">Confirm employee coverage, statutory limits and state-specific wages before processing payroll. Standard West Bengal PT rates apply from October 2026; earlier months use the previous standard slabs when the current defaults are unchanged. Bonus provision uses a full-year estimate unless you enter an override.</div><div class="grid">'+
 models.map(([k,l,min,max])=>field(k,l,c[k],{min,max,step:'any'})).join('')+
 c.ptLimits.map((v,i)=>field('ptLimit'+i,'PT threshold '+(i+1)+' (₹)',v)).join('')+
 c.ptRates.map((v,i)=>field('ptRate'+i,'PT rate '+(i+1)+' (₹)',v)).join('')+
 '</div></details><button class="primary">Save settings</button></form></article>'+
 '<article class="backup-card"><h2>Payroll backup</h2><p>'+(!storageIssue?state.people.filter(e=>e.kind!=='Sample').length+' saved employee profile(s) · '+state.records.filter(r=>r.employee.kind!=='Sample').length+' monthly payroll record(s).':'Saved browser data needs attention.')+'</p><p>Download a private backup after each payroll run. Restoring replaces the records stored in this browser.</p><div class="actions">'+button('backup',unreadableSavedRaw!==null?'Download original recovery file':'Download this tab’s backup','primary')+button('backupBrowser','Download browser saved copy')+button('restore','Restore backup')+'<input id="restoreFile" type="file" accept=".json,application/json" hidden></div></article></div>';
}
function applyAllowanceStructure(data){
 const c=data.config;
 c.bonusBudgetUsesWages=true;
 c.alignBasicToWageTest=true;
 c.separateMonthlyBonusOverride=true;
 if(c.allowanceSplitVersion===3&&c.allowancePercentages){c.auditVersion=12;return data;}
 if(c.allowanceSplitVersion===3)return enableAutomaticAllowancePolicy(data);
 if(c.hraSplitVersion===2 && c.rates.every((rate,index)=>index===1||rate===0)){
  c.allowanceSplitVersion=3;
  return enableAutomaticAllowancePolicy(data);
 }
 data.people=data.people.map(employee=>employee.gross===undefined
  ?{...employee,gross:Math.max(1,Math.round(fixedGross(employee,c)))}
  :employee);
 c.rates=hraOnlyRates(standardHraRate);
 c.hraSplitVersion=2;
 c.allowanceSplitVersion=3;
 return enableAutomaticAllowancePolicy(data);
}
function enableAutomaticAllowancePolicy(data){
 const c=data.config;
 // Preserve the latest saved employee salary split and all prior monthly snapshots.
 // Clearing a manual field on an employee profile opts into the new automatic rate.
 data.people=data.people.map(e=>{
  if(e.gross===undefined)return e;
  const a=allowanceAmounts(e,c),f=fixedSalary(e,c);
  return {...e,allowanceAmounts:{hra:f[2],conveyance:f[5],meal:f[6],responsibility:a.responsibility??f[4],responsibilityEnabled:a.responsibilityEnabled,conveyanceVerified:a.conveyanceVerified}};
 });
 c.allowancePercentages={...defaultAllowancePercentages};
 c.auditVersion=12;
 return data;
}
function validAllowancePercentages(rates){
 return rates&&allowanceKeys.every(k=>number(rates[k])&&rates[k]<=50)&&total(allowanceKeys.map(k=>rates[k]))<=50+1e-9;
}
function validZoneASchedule(schedule){
 return Boolean(schedule&&validMonth(schedule.from)&&validMonth(schedule.through)&&schedule.from<=schedule.through&&
  Array.isArray(schedule.monthly)&&schedule.monthly.length===zoneAWages.length&&
  schedule.monthly.every(rate=>Number.isSafeInteger(rate)&&rate>=1&&rate<=100000000));
}
function validateBackup(data){
 const fail=()=>{throw new Error('The file is not a valid Hollywood Laundry payroll backup.')};
 const range=(x,min,max=Infinity)=>number(x)&&x>=min&&x<=max;
 const array=(a,n,test)=>Array.isArray(a)&&a.length===n&&a.every(test);
 const config=c=>c&&(c.allowancePercentages===undefined||validAllowancePercentages(c.allowancePercentages))&&(c.zoneASchedule===undefined||validZoneASchedule(c.zoneASchedule))&&array(c.rates,7,number)&&array(c.caps,5,number)&&models.every(([k,_,min,max])=>range(c[k],min,max))&&array(c.ptLimits,4,number)&&c.ptLimits.every((v,i)=>i===0||v>c.ptLimits[i-1])&&array(c.ptRates,4,number);
 const str=x=>typeof x==='string'&&x.length<=150;
 const allowanceAmount=v=>Number.isSafeInteger(v)&&range(v,0,100000000);
 const validAllowances=a=>a&&allowanceKeys.every(k=>a[k]===null||allowanceAmount(a[k]))&&['conveyanceVerified','responsibilityEnabled'].every(k=>typeof a[k]==='boolean');
 const employee=e=>e&&(e.salaryPolicy===undefined||['standard','hra-only','legacy'].includes(e.salaryPolicy))&&(e.hraApplicable===undefined||typeof e.hraApplicable==='boolean')&&(e.pfExclusionVerified===undefined||typeof e.pfExclusionVerified==='boolean')&&(e.pfPreviouslyCovered===undefined||typeof e.pfPreviouslyCovered==='boolean')&&(e.allowanceAmounts===undefined||validAllowances(e.allowanceAmounts))&&(e.leaveDays===undefined||(Number.isInteger(e.leaveDays)&&e.leaveDays>=0&&e.leaveDays<=365))&&(e.wageStructure===undefined||wageStructures.includes(e.wageStructure)||Object.hasOwn(wbWageFloors,e.wageStructure))&&(e.wageStructure!==customWageFloor||(Number.isSafeInteger(e.customFloor)&&range(e.customFloor,1,100000000)))&&['id','code','name','store','role'].every(k=>str(e[k]))&&e.id&&e.code&&e.name&&(e.gross===undefined?range(e.basic,.01):Number.isSafeInteger(e.gross)&&range(e.gross,1,100000000))&&range(e.agencyFee,0,100)&&(e.agencyMode===undefined||agencyModes.includes(e.agencyMode))&&(e.agencyFixed===undefined||range(e.agencyFixed,0,100000000))&&(e.agencyMode!=='Fixed'||range(e.agencyFixed,0,100000000))&&number(e.relief)&&['Sample','Employee'].includes(e.kind)&&['Capped','Full','Excluded'].includes(e.pf)&&['Auto','Covered','Excluded'].includes(e.esi)&&['pt','lwf','gratuity','bonus'].every(k=>typeof e[k]==='boolean')&&(e.bonusMode===undefined||e.bonusMode===legacyGrossBonus||bonusChoices.includes(e.bonusMode))&&(e.bonusMode!=='Enter annual provision'||number(e.bonusAnnual));
 if(!data||data.version!==1||!config(data.config)||!Array.isArray(data.people)||!Array.isArray(data.records)||!data.people.every(employee))fail();
 const ids=new Set(data.people.map(e=>e.id));
 if(ids.size!==data.people.length||new Set(data.people.map(e=>e.code.toLowerCase())).size!==ids.size)fail();
 const saved=new Set();
 for(const r of data.records){
  if(!r||!validMonth(r.month)||!employee(r.employee)||r.employee.id!==r.id||!config(r.config)||!r.inputs)fail();
  if(r.config.allowanceSplitVersion===3&&r.employee.gross!==undefined&&r.employee.gross<minimumGross(r.employee,r.config))fail();
   const p=r.inputs,key=JSON.stringify([r.id,r.month]);
  if(saved.has(key)||!monthKeys.every(k=>k.endsWith('Override')?(p[k]===null||number(p[k])):number(p[k]))||p.paid>days(r.month)||p.esiDays>days(r.month)||(p.responsibilityDays!=null&&!range(p.responsibilityDays,0,days(r.month)))||(p.esiContinue!==undefined&&typeof p.esiContinue!=='boolean')||!array(p.awards,5,number)||typeof p.reviewed!=='boolean')fail();
  saved.add(key);
 }
 return data;
}
function download(name,blob){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function excelArchive(files){
 const encoder=new TextEncoder(), chunks=[], directory=[];
 let offset=0, directoryLength=0;
 for(const [path,content] of Object.entries(files)){
  const name=encoder.encode(path), data=encoder.encode(content);
  let checksum=0xffffffff;
  for(const byte of data){
   checksum^=byte;
   for(let i=0;i<8;i++)checksum=(checksum>>>1)^(checksum&1?0xedb88320:0);
  }
  checksum^=0xffffffff;
  const local=new DataView(new ArrayBuffer(30));
  local.setUint32(0,0x04034b50,true);
  local.setUint16(4,20,true);
  local.setUint16(12,33,true);
  local.setUint32(14,checksum,true);
  local.setUint32(18,data.length,true);
  local.setUint32(22,data.length,true);
  local.setUint16(26,name.length,true);
  const central=new DataView(new ArrayBuffer(46));
  central.setUint32(0,0x02014b50,true);
  central.setUint16(4,20,true);
  new Uint8Array(central.buffer).set(new Uint8Array(local.buffer,4,26),6);
  central.setUint32(42,offset,true);
  chunks.push(local.buffer,name,data);
  directory.push(central.buffer,name);
  offset+=30+name.length+data.length;
  directoryLength+=46+name.length;
 }
 const end=new DataView(new ArrayBuffer(22));
 end.setUint32(0,0x06054b50,true);
 end.setUint16(8,directory.length/2,true);
 end.setUint16(10,directory.length/2,true);
 end.setUint32(12,directoryLength,true);
 end.setUint32(16,offset,true);
 return new Blob([...chunks,...directory,end.buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function salaryExcel(e,x,opts={}){
 const p=opts.p??{},payroll=!!opts.payroll,agency=!!opts.includeAgency;
 const rows=[
  ['Hollywood Laundry · '+(payroll?'Employee payroll report':'Salary and CTC estimate')],
  ['Employee',e.name||''],['Code',e.code||''],...(opts.month?[['Payroll month',monthText(opts.month)]]:[]),...(e.store?[['Store',e.store]]:[]),...(e.role?[['Role',e.role]]:[]),[],
  ['Salary component','Basis','Monthly (INR)','Yearly (INR)'],
  ...['Basic Pay',...allowances].flatMap((name,i)=>x.fixed[i]?[ [name,'',x.fixed[i],rnd(x.fixed[i]*12)] ]:[]),
  ['Gross salary','',x.grossFixed,rnd(x.grossFixed*12)],[],
  ['Take-home detail','Basis','Monthly (INR)',''],
  ...(payroll?[['Earned fixed salary','',x.grossEarned],...[["Incentives",x.incentive],["Overtime",x.ot],["Other earnings",p.other],["Bonus paid",p.bonusCash]].filter(([,v])=>v).map(([label,v])=>[label,'',v]),['Gross cash earnings','',x.gross]]:[]),
  (x.pfOff?['PF status','OFF · verified exclusion']:['Employee PF','',x.pf]),['ESI coverage',x.esiStatus],['ESI entry wage','',rnd(x.regularWage)],['ESI contribution wage','',x.esiWage],['Employee ESI','',x.esi],
  ['Professional tax','',x.pt],['Employee welfare fund','',x.lwf],
  ...(payroll&&p.tds?[['TDS','',p.tds]]:[]),...(payroll&&p.deductions?[['Other deductions','',p.deductions]]:[]),
  [payroll?'Net take-home':'Estimated take-home',payroll?'This month':'Full-month estimate',x.take],...(payroll&&p.reimburse?[['Reimbursements','',p.reimburse],['Cash payable','',x.cash]]:[]),[],
  ['CTC component','Basis','Monthly (INR)','Yearly (INR)'],
  ...reportCtcRows(x).map(([name,basis,monthly,yearly])=>[name,basis,rnd(monthly),yearly??rnd(monthly*12)]),[],
  ...(agency?[['Company cost','Basis','Monthly (INR)',payroll?'':'Annual (INR)'],...companyCostRows(x,e,p,payroll).map(([name,basis,value])=>[name,basis,value,payroll?'':name==='Employee fixed CTC'?x.annual:name==='Total company cost'?rnd(x.annual+(value-x.fixedCtc)*12):rnd(value*12)]),[]]:[]),
  ['Modelled statutory wage base',x.guarded?'Genuine HRA initially excluded. Includes any modelled add-back.':'Historical wage basis includes applicable exclusions and add-back.',rnd(x.regularWage)],
  ['Review','Verify the wage add-back and applicable statutory limits before payment.'],
  ...x.warnings.map(warning=>['Review',warning])
 ];
 const xml=value=>html(String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,''));
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const packageRel='http://schemas.openxmlformats.org/package/2006/relationships';
 const merges=['A1:D1'];
 const sheetRows=rows.map((row,i)=>{
  const number=i+1, label=row[0]||'';
  const heading=['Salary component','CTC component','Company cost','Take-home detail'].includes(label);
  const totalRow=['Gross salary','Estimated take-home','Net take-home','Cash payable','Fixed CTC before leave',fixedCtcSubtotal,'Total including leave before gratuity',finalFixedCtc,'Total company cost'].includes(label);
  const gratuity=label.startsWith('Gratuity provision');
  const note=label==='Review';
  const employeeField=['Employee','Code','Payroll month','Store','Role'].includes(label);
  const height=i===0?32:!row.length?7:heading?23:employeeField?32:
   Math.max(19,15*Math.ceil(Math.max(label.length/26,String(row[1]||'').length/(note?70:43)))+5);
  if(note||employeeField)merges.push('B'+number+':D'+number);
  const cells=Array.from({length:row.length?4:0},(_,j)=>{
   const value=row[j]??'',ref=String.fromCharCode(65+j)+number;
   const style=i===0?1:heading?2:totalRow?(j>=2?5:4):gratuity?(j>=2?7:6):j>=2?3:0;
   return typeof value==='number'?'<c r="'+ref+'" s="'+style+'"><v>'+value+'</v></c>':
    '<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>';
  }).join('');
  return '<row r="'+number+'" ht="'+height+'" customHeight="1">'+cells+'</row>';
 }).join('');
 const styles='<styleSheet xmlns="'+ns+'">'+
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00;(#,##0.00);0.00"/></numFmts>'+
  '<fonts count="4"><font><sz val="11"/><color rgb="FF24372F"/><name val="Calibri"/></font>'+
  '<font><b/><sz val="17"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>'+
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>'+
  '<font><b/><sz val="11"/><color rgb="FF1C433F"/><name val="Calibri"/></font></fonts>'+
  '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+
  ['1C433F','E7EFE7','FBF0D7'].map(color=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+color+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+'</fills>'+
  '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="hair"><color rgb="FFDCE4DC"/></bottom><diagonal/></border></borders>'+
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
  '<cellXfs count="8">'+[[0,0,1,0],[1,2,0,0],[2,2,0,0],[0,0,1,164],[3,3,1,0],[3,3,1,164],[3,4,1,0],[3,4,1,164]].map(([font,fill,border,format])=>
   '<xf numFmtId="'+format+'" fontId="'+font+'" fillId="'+fill+'" borderId="'+border+'" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" horizontal="'+(format?'right':'left')+'" wrapText="1"/></xf>').join('')+
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 return excelArchive({
  '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
  '_rels/.rels':'<Relationships xmlns="'+packageRel+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Salary and CTC" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">&apos;Salary and CTC&apos;!$A$1:$D$'+rows.length+'</definedName></definedNames></workbook>',
  'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+packageRel+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
  'xl/styles.xml':styles,
  'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="2" width="53" customWidth="1"/><col min="3" max="4" width="17" customWidth="1"/></cols><sheetData>'+sheetRows+'</sheetData><mergeCells count="'+merges.length+'">'+merges.map(ref=>'<mergeCell ref="'+ref+'"/>').join('')+'</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.35" bottom="0.35" header="0.15" footer="0.15"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"/></worksheet>'
 });
}
function reportFilename(e,m,kind='Salary and CTC'){
 const clean=v=>String(v||'').normalize('NFC').replace(/[\x00-\x1f<>:"/\\|?*]+/g,' ').replace(/\s+/g,' ').trim().replace(/^[. ]+|[. ]+$/g,'').slice(0,100);
 return [clean(e?.name)||'Employee',clean(e?.code),kind,m].filter(Boolean).join(' - ');
}
function downloadReportExcel(data,includeAgency){
 const payroll=data.title==='Employee payroll report',x=calculate(data.e,data.p,data.c,data.m);
 download(reportFilename(data.e,data.m,payroll?'Payroll':'Salary and CTC')+'.xlsx',salaryExcel(data.e,x,{payroll,includeAgency,p:data.p,month:data.m}));
}
function csvCell(v){let s=String(v??'');if(typeof v==='string'&&(/^[\s\uFEFF]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s)))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function exportCsv(includeAgency=true,includeGratuity=true){
 const rows=state.records.filter(r=>r.month===activeMonth&&r.employee.kind!=='Sample');
 if(!rows.length){say('Save an employee payroll record before exporting this month.');return}
 const estimates=rows.map(r=>calculate({...r.employee,gratuity:includeGratuity&&r.employee.gratuity},r.inputs,r.config,r.month));
 const salaryIndices=[0,2,...[1,3,4,5,6,7].filter(i=>estimates.some(x=>x.fixed[i]!==0))];
 const hasResponsibility=estimates.some(x=>x.responsibilityEarned!==0);
 const csv=[['Payroll month','Code','Employee','Store','Status',...salaryIndices.map(i=>i===0?'Basic Pay':allowances[i-1]),'Fixed gross','Paid days','Earned fixed salary',...(hasResponsibility?['Responsibility allowance earned']:[]),'Incentives','OT minutes','OT pay','Gross cash earnings','Employee PF','ESI coverage','ESI statutory wage','ESI contribution wage','Employee ESI','Employer ESI','Professional tax','Welfare fund','TDS','Other deductions','Take-home','Reimbursements','Cash payable','Fixed monthly CTC','Fixed annual CTC','Employee CTC this month',...(includeAgency?['Agency service fee','Unrecoverable agency GST']:[]),'Company cost']];
 for(const r of rows){const e={...r.employee,gratuity:includeGratuity&&r.employee.gratuity},p=r.inputs,x=calculate(e,p,r.config,r.month);csv.push([r.month,e.code,e.name,e.store,p.reviewed&&!x.warnings.length?'Reviewed':'Draft',...salaryIndices.map(i=>x.fixed[i]),x.grossFixed,p.paid,x.grossEarned,...(hasResponsibility?[x.responsibilityEarned]:[]),x.incentive,p.ot,x.ot,x.gross,x.pf,x.esiStatus,rnd(x.regularWage),x.esiWage,x.esi,x.erEsi,x.pt,x.lwf,p.tds,p.deductions,x.take,p.reimburse,x.cash,x.fixedCtc,x.annual,x.ctc,...(includeAgency?[x.agency,x.feeGst]:[]),includeAgency?x.company:x.companyWithoutAgency])}
 download('Hollywood_Payroll_'+activeMonth+'.csv',new Blob(['\uFEFF',csv.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
}
// Shared one-page report data. It never changes the underlying payroll calculation.
const reportMoney=new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
function employeeReportModel(e,p,c,m,title,description,includeAgency=false){
 const x=calculate(e,p,c,m),payroll=title==='Employee payroll report';
 const labels=['Basic Pay',...allowances];
 const salary=x.fixed.flatMap((v,i)=>i===0||v!==0?[[labels[i],reportMoney.format(v),(x.grossFixed?v/x.grossFixed*100:0).toFixed(1)+'%']]:[]);
 salary.push(['Fixed gross',reportMoney.format(x.grossFixed),'100%']);
 const pay=[];
 if(payroll&&x.grossEarned!==x.grossFixed)pay.push(['Earned fixed salary',reportMoney.format(x.grossEarned)]);
 for(const [label,v] of [['Incentives',x.incentive],['Overtime',x.ot],['Other earnings',p.other],['Bonus paid',p.bonusCash]])if(v)pay.push([label,reportMoney.format(v)]);
 pay.push(['Gross cash earnings',reportMoney.format(x.gross)]);
 for(const [label,v] of [['Employee PF',x.pf],['Employee ESI',x.esi],['Professional tax',x.pt],['Welfare fund',x.lwf],['TDS',p.tds],['Other deductions',p.deductions]])if(v)pay.push([label,reportMoney.format(v)]);
 pay.push(['Total deductions',reportMoney.format(x.pf+x.esi+x.pt+x.lwf+p.tds+p.deductions)],['Net take-home',reportMoney.format(x.take)]);
 if(p.reimburse)pay.push(['Reimbursements',reportMoney.format(p.reimburse)],['Cash payable',reportMoney.format(x.cash)]);
 const ctc=reportCtcRows(x).map(([label,basis,value,annual])=>{
  if(['Fixed gross pay',fixedCtcSubtotal,'Fixed CTC before leave','Total including leave before gratuity',finalFixedCtc].includes(label))basis='—';
  if(label.startsWith('Gratuity provision'))basis=x.gratuityIncluded?reportMoney.format(x.regularWage)+' × '+c.gratuityDays+' ÷ '+c.gratuityDivisor+' ÷ 12':'Not included';
  if(label==='Leave provision')basis='Gross ÷ 26 × '+x.leaveDays+' days ÷ 12';
  return [label,basis,reportMoney.format(value),reportMoney.format(annual??rnd(value*12))];
 });
 const annualBonus=x.ctcParts.find(row=>/bonus/i.test(row[0]));
 const bonus=reportMoney.format(annualBonus?rnd(annualBonus[2]*12):0);
 const minimum=x.bonusEligible?reportMoney.format(Math.max(100,x.bonusWage)):'Above configured limit';
 const checks=[
  ['PF status / ESI coverage',(x.pfOff?'OFF (verified)':reportMoney.format(x.pfWage))+' / '+x.esiStatus],
  ['ESI contribution wage / entry ceiling',reportMoney.format(x.esiWage)+' / '+reportMoney.format(x.esiCap)],
  ['Annual bonus budget / modelled minimum',bonus+' / '+minimum],
  
 ];
 const notes=['Annual CTC uses unrounded monthly provisions. Estimated benefits and statutory eligibility must be reviewed before payroll.'];
 const agencyRows=includeAgency?companyCostRows(x,e,p,payroll).map(([label,basis,v])=>[label==='Agency service fee'?(x.agencyMode==='Fixed'?'Agency fee (fixed)':'Agency fee ('+x.agencyRate+'%)'):label,reportMoney.format(v),(payroll?'':reportMoney.format(label==='Employee fixed CTC'?x.annual:label==='Total company cost'?x.annual+(v-x.fixedCtc)*12:v*12))]):[];
 if(includeAgency&&x.feeGst>0)notes.push('Agency GST is an estimate of the unrecoverable cost; verify against the agency invoice.');
 if(x.warnings.length)notes.push('Review required: '+x.warnings.length+' calculator warning'+(x.warnings.length===1?'':'s')+'. See the calculator or Excel export before finalising.');
 return {title,description,month:monthText(m),name:e.name||'Unnamed employee',identity:[e.code,e.store,e.role].filter(Boolean).join(' · '),
  metrics:[[payroll?'Fixed monthly gross':'Monthly gross',reportMoney.format(x.grossFixed)],['Net take-home',reportMoney.format(x.take)],['Monthly fixed CTC',reportMoney.format(x.fixedCtc)],['Annual fixed CTC',reportMoney.format(x.annual)]],salary,pay,ctc,checks,notes,agencyRows,payroll};
}
const reportTotal=label=>['Fixed gross','Total deductions','Net take-home','Cash payable','Fixed CTC before leave',fixedCtcSubtotal,'Total including leave before gratuity',finalFixedCtc,'Total company cost'].includes(label);
function employeePrintReport(e,p,c,m,title,description,includeAgency=false){
 const d=employeeReportModel(e,p,c,m,title,description,includeAgency);
 const table=(rows,headers,cls)=>'<table class="'+cls+'"><thead><tr>'+headers.map((v,i)=>'<th'+(i>0?' class="num"':'')+'>'+html(v)+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(row=>'<tr class="'+(row[0]===finalFixedCtc?'report-final':reportTotal(row[0])?'report-total':'')+'">'+row.map((v,i)=>'<td'+(i>0&&(cls!=='report-ctc'||i>1)?' class="num"':'')+'>'+html(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 return '<div class="employee-one-page"><div class="report-header"><div class="report-brand">HOLLYWOOD LAUNDRY SERVICE</div><span>'+html(d.month)+'</span></div>'+
 '<h1>'+html(d.title)+'</h1><div class="report-person"><strong>'+html(d.name)+'</strong><span>'+html(d.identity)+'</span><small>'+html(d.description)+' · All amounts in INR</small></div>'+
 '<div class="report-metrics">'+d.metrics.map(([label,value])=>'<div><small>'+html(label)+'</small><strong>'+html(value)+'</strong></div>').join('')+'</div>'+
 '<div class="report-columns"><section><h3>Fixed salary breakup</h3>'+table(d.salary,['Component','Monthly','%'],'report-salary')+(d.agencyRows.length?'<h3 class="agency-heading">Company cost</h3>'+table(d.agencyRows.map(row=>d.payroll?row.slice(0,2):row),d.payroll?['Component','This month']:['Component','Monthly','Annual'],d.payroll?'report-pay':'report-agency'):'')+'</section>'+
 '<section><h3>Take-home pay</h3>'+table(d.pay,['Component','Monthly'],'report-pay')+'</section></div>'+
 '<section><h3>Monthly &amp; annual CTC</h3>'+table(d.ctc,['Component','Calculation basis','Monthly','Annual'],'report-ctc')+'</section>'+
 '<div class="report-checks">'+d.checks.map(([label,value])=>'<div><span>'+html(label)+'</span><strong>'+html(value)+'</strong></div>').join('')+'</div>'+
 '<div class="report-notes">'+d.notes.map(v=>'<p>'+html(v)+'</p>').join('')+'</div></div>';
}
// A self-contained, one-page vector PDF. Standard fonts cover report labels;
// non-Latin employee details are drawn as high-resolution text images on demand.
function employeePdf(d){
 const W=595.28,H=841.89,M=34,R=W-M,C=W-2*M;
 const commands=[],images=[],measure=document.createElement('canvas').getContext('2d');
 const green='#1c433f',ink='#20352f',muted='#53685f',light='#eaf0e9',line='#d8e2d9',gold='#e0c487';
 const fmt=v=>Number(v.toFixed(3)).toString();
 const rgb=h=>[1,3,5].map(i=>fmt(parseInt(h.slice(i,i+2),16)/255)).join(' ');
 const normalized=s=>String(s).replace(/₹/g,'INR ').replace(/×/g,'x').replace(/÷/g,'/').replace(/[–—]/g,'-').replace(/·/g,' / ').replace(/⅓/g,' 1/3').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g,' ').trim();
 function fontSpec(sz,face){return (face==='F2'?'bold ':face==='F3'?'bold ':'')+sz+'px '+(face==='F3'?'Georgia,serif':'Arial, "Noto Sans Bengali", "Noto Sans Devanagari", sans-serif')}
 function width(s,sz,face){measure.font=fontSpec(sz,face);return measure.measureText(s).width;}
 function rect(x,y,w,h,fill){commands.push(rgb(fill)+' rg '+fmt(x)+' '+fmt(H-y-h)+' '+fmt(w)+' '+fmt(h)+' re f');}
 function rule(x,y,w,color=line){commands.push(rgb(color)+' RG .5 w '+fmt(x)+' '+fmt(H-y)+' m '+fmt(x+w)+' '+fmt(H-y)+' l S');}
 function text(x,y,value,sz=9,face='F1',color=ink,align='left',max=Infinity,bg='#ffffff'){
  let s=normalized(value);if(!s)return;
  let w=width(s,sz,face);if(w>max){sz=Math.max(5.8,sz*max/w*.96);w=width(s,sz,face);}
  let left=align==='right'?x-w:align==='center'?x-w/2:x;
  if(/^[\x20-\x7e]*$/.test(s)){
   const esc=s.replace(/([\\()])/g,'\\$1');
   commands.push('BT /'+face+' '+fmt(sz)+' Tf '+rgb(color)+' rg 1 0 0 1 '+fmt(left)+' '+fmt(H-y)+' Tm ('+esc+') Tj ET');
  }else{
   const scale=4,canvas=document.createElement('canvas'),h=sz*1.65,ww=w+2;
   canvas.width=Math.ceil(ww*scale);canvas.height=Math.ceil(h*scale);
   const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.fillStyle=bg;ctx.fillRect(0,0,ww,h);ctx.font=fontSpec(sz,face);ctx.textBaseline='alphabetic';ctx.fillStyle=color;ctx.fillText(s,1,sz*1.15);
   const bytes=Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.96).split(',')[1]),c=>c.charCodeAt(0));
   images.push({bytes,w:canvas.width,h:canvas.height});
   commands.push('q '+fmt(ww)+' 0 0 '+fmt(h)+' '+fmt(left-1)+' '+fmt(H-y+sz*1.15-h)+' cm /I'+images.length+' Do Q');
  }
 }
 function wrap(value,sz,face,max){
  const words=normalized(value).split(' '),out=[];let row='';
  for(const word of words){const candidate=(row+' '+word).trim();if(row&&width(candidate,sz,face)>max){out.push(row);row=word;}else row=candidate;}if(row)out.push(row);return out;
 }
 function sectionTitle(x,y,label){text(x,y,label,11,'F2',green);}
 function smallTable(x,y,w,rows,headers,hasPercent=false,annualWidth=0){
  const rightOffset=hasPercent?(annualWidth?annualWidth+9:41):5;
  rect(x,y,w,17,light);text(x+5,y+11,headers[0],8,'F2',green,'left',w*.43);
  if(hasPercent){text(x+w-rightOffset,y+11,headers[1],8.5,'F2',green,'right',78);text(x+w-5,y+11,headers[2],8.5,'F2',green,'right',annualWidth||35);}
  else text(x+w-5,y+11,headers[1],8,'F2',green,'right',85);
  y+=17;
  for(const row of rows){const bold=reportTotal(row[0]),f=bold?'F2':'F1';if(bold)rect(x,y,w,15,light);
   text(x+5,y+10.5,row[0],9,f,ink,'left',hasPercent?w-(annualWidth?137:122):w-91,bold?light:'#ffffff');
   text(x+w-rightOffset,y+10.5,row[1],9,f,ink,'right',annualWidth?59:82,bold?light:'#ffffff');
   if(hasPercent)text(x+w-5,y+10.5,row[2],8.7,f,muted,'right',annualWidth?53:34,bold?light:'#ffffff');
   rule(x,y+15,w);y+=15;
  }return y;
 }
 // Brand and identity.
 rect(M,30,4,20,gold);text(M+11,42,'HOLLYWOOD LAUNDRY SERVICE',10,'F2',green);
 text(R,42,d.month,9,'F2',muted,'right',140);
 rule(M,52,C,green);
 text(M,78,d.title,23,'F3',green,'left',C);
 text(M,100,d.name,14,'F2',ink,'left',C);
 text(M,114,d.identity,9.2,'F1',muted,'left',C);
 text(R,126,d.description+' / All amounts INR',8.3,'F1',muted,'right',C);
 // Financial highlights.
 const gap=5,cardW=(C-3*gap)/4;let y=135;
 d.metrics.forEach(([label,value],i)=>{const x=M+i*(cardW+gap),bg=i===2?green:light,fg=i===2?'#ffffff':ink;
  rect(x,y,cardW,44,bg);text(x+7,y+12,label,8,'F2',i===2?'#dcebe3':muted,'left',cardW-14,bg);
  text(x+7,y+32,value,14,'F2',fg,'left',cardW-14,bg);});
 y+=63;const colGap=13,colW=(C-colGap)/2;
 sectionTitle(M,y,'Fixed salary breakup');sectionTitle(M+colW+colGap,y,'Take-home pay');y+=7;
 let endLeft=smallTable(M,y,colW,d.salary,['Component','Monthly','%'],true);
 if(d.agencyRows.length){sectionTitle(M,endLeft+16,'Company cost');const agencyTable=d.agencyRows.map(r=>d.payroll?r.slice(0,2):r);endLeft=smallTable(M,endLeft+23,colW,agencyTable,d.payroll?['Component','This month']:['Component','Monthly','Annual'],!d.payroll,d.payroll?0:55);}
 const endRight=smallTable(M+colW+colGap,y,colW,d.pay,['Component','Monthly']);
 y=Math.max(endLeft,endRight)+20;
 sectionTitle(M,y,'Monthly & annual CTC');y+=7;
 const a=M+5,b=M+182,monthly=R-100,annual=R-5,headH=18,rowH=17;
 rect(M,y,C,headH,green);
 text(a,y+12,'Component',8.5,'F2','#ffffff');text(b,y+12,'Calculation basis',8.5,'F2','#ffffff');text(monthly,y+12,'Monthly',8.5,'F2','#ffffff','right');text(annual,y+12,'Annual',8.5,'F2','#ffffff','right');y+=headH;
 for(const row of d.ctc){
  const final=row[0]===finalFixedCtc,bold=reportTotal(row[0]),bg=final?green:bold?light:'#ffffff',fg=final?'#ffffff':ink,f=bold?'F2':'F1';
  if(bold)rect(M,y,C,rowH,bg);
  text(a,y+11.6,row[0],9.2,f,fg,'left',172,bg);
  text(b,y+11.6,row[1],8.4,'F1',final?'#ffffff':muted,'left',monthly-b-83,bg);
  text(monthly,y+11.6,row[2],9.2,f,fg,'right',88,bg);text(annual,y+11.6,row[3],9.2,f,fg,'right',90,bg);
  if(!final)rule(M,y+rowH,C);y+=rowH;
 }
 y+=15;sectionTitle(M,y,'Coverage & provision checks');y+=6;
 for(const [label,value] of d.checks){
  text(M+2,y+9,label,8.2,'F1',muted,'left',C*.47);
  text(R-2,y+9,value,8.2,'F2',ink,'right',C*.51);rule(M,y+14,C);y+=14;
 }
 y+=10;
 for(const note of d.notes)for(const row of wrap(note,8,'F1',C)){text(M,y,row,8,'F1',muted);y+=10.2;}
 y+=4;
 // Scale only unusually dense reports, retaining one physical A4 page.
 const scale=Math.min(1,(H-2*M)/(y-M));const dx=(W-W*scale)/2,dy=(H-M)*(1-scale);
 const stream='q '+fmt(scale)+' 0 0 '+fmt(scale)+' '+fmt(dx)+' '+fmt(dy)+' cm\n'+commands.join('\n')+'\nQ';
 const enc=new TextEncoder(),bytes=v=>typeof v==='string'?enc.encode(v):v;
 const objects=[null];
 const add=v=>(objects.push(Array.isArray(v)?v:[v]),objects.length-1);
 const catalog=add('<< /Type /Catalog /Pages 2 0 R >>');
 add('<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
 const imageRefs=images.map((_,i)=>'/I'+(i+1)+' '+(8+i)+' 0 R').join(' ');
 add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> '+(images.length?'/XObject << '+imageRefs+' >>':'')+' >> /Contents 7 0 R >>');
 add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
 add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 add('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>');
 add(['<< /Length '+bytes(stream).length+' >>\nstream\n',stream,'\nendstream']);
 for(const img of images)add(['<< /Type /XObject /Subtype /Image /Width '+img.w+' /Height '+img.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+img.bytes.length+' >>\nstream\n',img.bytes,'\nendstream']);
 const chunks=[],offsets=[0];let size=0;function append(v){const b=bytes(v);chunks.push(b);size+=b.length;}
 append('%PDF-1.4\n');for(let i=1;i<objects.length;i++){offsets[i]=size;append(i+' 0 obj\n');for(const part of objects[i])append(part);append('\nendobj\n');}
 const xref=size;append('xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root '+catalog+' 0 R >>\nstartxref\n'+xref+'\n%%EOF');
 return new Blob(chunks,{type:'application/pdf'});
}

function printHeading(title,subtitle){
 return '<header><div class="brand">Hollywood Laundry Service</div><h1>'+title+'</h1><p>'+subtitle+'</p></header>';
}
function buildPrintReport(action,data,includeAgency=false,includeGratuity=true){
 if(action==='printRegister'){
  const rows=state.records.filter(r=>r.month===activeMonth&&r.employee.kind!=='Sample');
  const adjusted=rows.map(r=>({...r,employee:{...r.employee,gratuity:includeGratuity&&r.employee.gratuity}}));
  const values=adjusted.map(r=>calculate(r.employee,r.inputs,r.config,r.month));
  return printHeading('Monthly payroll register',html(monthText(activeMonth)))+
   '<p><strong>Employees</strong> '+rows.length+' · <strong>Total take-home</strong> '+cash(total(values.map(x=>x.take)))+
   ' · <strong>Total company cost</strong> '+cash(total(values.map(x=>includeAgency?x.company:x.companyWithoutAgency)))+'</p>'+recordTable(adjusted,includeAgency,includeAgency);
 }
 const payload=data||employeeReportPayload(action);
 return payload?employeePrintReport(payload.e,payload.p,payload.c,payload.m,payload.title,payload.description,includeAgency):'';
}
function employeeReportPayload(action){
 if(['printSalary','salaryPdf','salaryExcel'].includes(action)){
  const f=document.querySelector('#employeeForm'),gross=resolveSalaryGross(f);
  if(!gross)return null;
  const e={...employeePayProfile(f,gross),id:selected,name:f.elements.name.value,code:f.elements.code.value,store:f.elements.store.value,role:f.elements.role.value};
  return {e,p:estimateInputs(e,state.config,activeMonth),c:state.config,m:activeMonth,title:'Salary and CTC estimate',description:'Full-month estimate'};
 }
 if(!draft)return null;
 const p=readPay(),saved=record(draft.id,draft.month);
 const unchanged=saved&&Object.keys(p).every(key=>JSON.stringify(saved.inputs[key])===JSON.stringify(p[key]))&&JSON.stringify(saved.employee)===JSON.stringify(draft.employee)&&JSON.stringify(saved.config)===JSON.stringify(draft.config);
 return {e:draft.employee,p,c:draft.config,m:draft.month,title:'Employee payroll report',description:unchanged?(draft.employee.kind==='Sample'?'Sample':'Saved record'):'Unsaved payroll preview'};
}
let pendingReport=null;
const reportDialog=document.querySelector('#reportOptionsDialog');
function openReportOptions(action){
 const register=action==='printRegister'||action==='csv';
 const data=register?null:employeeReportPayload(action);
 if(!register&&!data){say('Enter a valid salary amount before generating a report.');return;}
 const rows=register?state.records.filter(r=>r.month===activeMonth&&r.employee.kind!=='Sample'):[];
 if(register&&!rows.length){say('Save an employee payroll record before exporting this month.');return;}
 const hasAgency=register?rows.some(r=>agencyConfigured(r.employee)):agencyConfigured(data.e);
 pendingReport={action,data,register};
 const format=action.endsWith('Pdf')?'PDF':action==='csv'?'CSV':action.endsWith('Excel')?'Excel':'Print';
 reportDialog.innerHTML='<form id="reportOptionsForm"><div class="report-dialog-heading"><h2 id="reportOptionsTitle">Generate '+format+' report</h2><p>Choose what appears in this report. Saved payroll and employee settings will not change.</p></div>'+
  '<div class="report-choice">'+check('includeGratuity',register?'Include gratuity provisions where recorded':'Include gratuity in final CTC',register||data.e.gratuity)+'<small>Unchecked: omit gratuity and recalculate the report total.</small></div>'+
  '<div class="report-choice"><label><input name="includeAgency" type="checkbox"'+(hasAgency?'':' disabled')+'> Include agency cost</label><small>'+(hasAgency?'Includes the agency fee, GST and internal company cost. Unchecked: omit these agency amounts.':'No agency fee is configured for this report.')+'</small></div>'+
  '<div id="reportTotals" class="report-totals" aria-live="polite"></div><div class="actions report-dialog-actions"><button type="button" data-cancel-report>Cancel</button><button type="submit" class="primary">'+(format==='Print'?'Print report':format==='PDF'?'Generate PDF':'Download '+(register?'CSV':'Excel'))+'</button></div></form>';
 refreshReportTotals();reportDialog.showModal();
}
function refreshReportTotals(){
 if(!pendingReport)return;
 const f=document.querySelector('#reportOptionsForm'),box=document.querySelector('#reportTotals');
 if(!f||!box)return;
 const includeGratuity=f.elements.includeGratuity.checked,includeAgency=f.elements.includeAgency.checked;
 const data=pendingReport.data;
 if(data){const e={...data.e,gratuity:includeGratuity},x=calculate(e,data.p,data.c,data.m);const company=companyCostRows(x,e,data.p,data.title==='Employee payroll report').at(-1)[2];
  box.innerHTML='<dl>'+line('Final monthly fixed CTC',x.fixedCtc)+line('Final yearly fixed CTC',x.annual)+(includeAgency?line('Company cost including agency',company):'')+'</dl>';
 }else box.innerHTML='';
}
reportDialog?.addEventListener('change',refreshReportTotals);
reportDialog?.addEventListener('click',ev=>{if(ev.target.closest('[data-cancel-report]')){pendingReport=null;reportDialog.close();}});
reportDialog?.addEventListener('close',()=>{pendingReport=null;});
reportDialog?.addEventListener('submit',ev=>{
 ev.preventDefault();if(!pendingReport)return;
 const {action,data,register}=pendingReport,f=ev.target,includeGratuity=f.elements.includeGratuity.checked,includeAgency=f.elements.includeAgency.checked;
 const payload=data?{...data,e:{...data.e,gratuity:includeGratuity},description:data.title==='Employee payroll report'&&data.e.gratuity!==includeGratuity?'Payroll report estimate':data.description}:null;
 pendingReport=null;reportDialog.close();
 if(action==='csv'){exportCsv(includeAgency,includeGratuity);return;}
 if(register){printA4(action,null,includeAgency,includeGratuity);return;}
 if(action.endsWith('Excel')){downloadReportExcel(payload,includeAgency);return;}
 if(action.endsWith('Pdf')){
  try{const model=employeeReportModel(payload.e,payload.p,payload.c,payload.m,payload.title,payload.description,includeAgency);
   download(reportFilename(payload.e,payload.m,payload.title==='Employee payroll report'?'Payroll':'Salary and CTC')+'.pdf',employeePdf(model));}
  catch(err){say('PDF download could not be generated. Please use Print and save as PDF.');console.error(err);}return;
 }
 printA4(action,payload,includeAgency,includeGratuity);
});
function printA4(action,data,includeAgency=false,includeGratuity=true){
 const report=buildPrintReport(action,data,includeAgency,includeGratuity);
 if(!report){say('Enter a valid salary amount before printing.');return;}
 const panel=document.querySelector('#printReport');
 panel.innerHTML=report;document.body.classList.add('report-print');
 const oldTitle=document.title,payload=data||(!['printRegister'].includes(action)?employeeReportPayload(action):null);
 document.title=payload?reportFilename(payload.e,payload.m,payload.title==='Employee payroll report'?'Payroll':'Salary and CTC'):'Hollywood Laundry - Payroll register - '+activeMonth;
 const cleanup=()=>{document.body.classList.remove('report-print');panel.innerHTML='';document.title=oldTitle};
 window.addEventListener('afterprint',cleanup,{once:true});window.print();
}
app.addEventListener('click',ev=>{
 const btn=ev.target.closest('button[data-action]');if(!btn)return;
 const action=btn.dataset.action,id=btn.dataset.id;
 if(action==='register'||action==='people'){navigate(action);return}
 if(action==='deleteEmployee'){openEmployeeDelete(id);return}
 if(action==='cancelEmployeeDelete'){document.querySelector('#employeeDeleteDialog')?.close();return}
 if(action==='confirmEmployeeDelete'||action==='confirmEmployeeAndPayrollDelete'){
  deleteEmployee(id,action==='confirmEmployeeAndPayrollDelete');return;
 }
 if(['newPayroll','editPayroll','addEmployee','editEmployee'].includes(action)){
  selected=id||'';view=action.endsWith('Employee')?'employee':'payroll';say(storageIssue);render();return;
 }
 if(action==='refreshRates'){
  const e=state.people.find(x=>x.id===id);if(!e)return;
  if(e.salaryPolicy!=='hra-only'){say('First review and save the updated Basic + HRA salary in Employees. This historical record is unchanged.');return;}
  if(record(draft.id,draft.month)&&!confirm('Apply the current profile to this already saved month? Only Save payroll record commits the revision.'))return;
  draft.inputs=readPay();draft.inputs.reviewed=false;draft.employee=snapshot(e);draft.config=snapshot(state.config);if(e.salaryPolicy==='hra-only'){if(hasPriorPf(e.id))draft.employee.pfPreviouslyCovered=true;if(initialPayrollInputs(e,state.config,draft.month).esiContinue)draft.inputs.esiContinue=true;}payrollView(false);say('Current profile and settings loaded. Review and save to update this month.');return;
 }
 if(['csv','salaryExcel','payrollExcel','salaryPdf','payrollPdf','print','printSalary','printRegister'].includes(action)){openReportOptions(action);return;}
 if(action==='backup'){
  const recovery=unreadableSavedRaw!==null,raw=recovery?unreadableSavedRaw:JSON.stringify(state,null,2);
  download('Hollywood_Payroll_'+(recovery?'Recovery':'Backup')+'_'+new Date().toISOString().slice(0,10)+'.json',new Blob([raw],{type:'application/json'}));
 }
 if(action==='backupBrowser'){
  try{const raw=localStorage.getItem(KEY);if(raw===null){say('No saved payroll data exists in this browser.');return;}
   download('Hollywood_Payroll_Browser_Copy_'+new Date().toISOString().slice(0,10)+'.json',new Blob([raw],{type:'application/json'}));
  }catch{say('Browser storage cannot be read.');}
 }
 if(action==='restore')document.querySelector('#restoreFile').click();
});
app.addEventListener('input',ev=>{
 const el=ev.target;
 if(el.id==='search'){query=el.value;document.querySelector('#recordTable').innerHTML=recordTable(state.records.filter(r=>r.month===activeMonth&&[r.employee.name,r.employee.code,r.employee.store].join(' ').toLowerCase().includes(query.toLowerCase())));}
 if(el.form?.id==='employeeForm'){
  if(el.name==='pf')handlePfChoice(el.form);
  if(el.name==='pfExclusionVerified'&&!el.checked)restorePfOn(el.form);
  if(el.name==='calcMonth'&&validMonth(el.value))activeMonth=el.value;
  // Preserve the entered amount when changing salary input mode.
  if(el.name==='wageStructure'&&el.value!==percentageSplit&&el.form.elements.salaryMode.value==='Monthly basic'){
   const previous=Number(el.form.elements.gross.value);
   const profile={...employeePayProfile(el.form,0),wageStructure:percentageSplit,customFloor:0};
   const gross=grossForBasic(profile,previous,state.config);
   el.form.elements.salaryMode.value='Monthly gross';
   if(previous>0&&gross>0)el.form.elements.gross.value=String(gross);
   say('Basic Pay is set by the selected wage structure. Converted the previous Basic Pay input to estimated monthly gross.');
  }
  employeePreview();
 }
 if(el.form?.id==='payForm'){
  if(el.name==='paid'){
   const wageDays=el.form.elements.esiDays;
   if(wageDays&&draft.config.allowanceSplitVersion===3&&Number(wageDays.value)===Number(el.dataset.previousPaid??draft.inputs.paid))wageDays.value=el.value;
   el.dataset.previousPaid=el.value;
  }
  payrollPreview();
 }
});
app.addEventListener('change',async ev=>{
 const el=ev.target;
 if(el.id==='month'&&validMonth(el.value)){activeMonth=el.value;render()}
 if(el.name==='calcMonth'&&el.form?.id==='employeeForm'&&validMonth(el.value)&&activeMonth!==el.value){activeMonth=el.value;employeePreview()}
 if(el.id==='payPerson'){selected=el.value;payrollView();}
 if(el.id==='restoreFile'&&el.files[0]){
  try{
   if(el.files[0].size>25000000)throw new Error('The backup exceeds 25 MB.');
   const data=applyAllowanceStructure(validateBackup(JSON.parse(await el.files[0].text())));
   if(confirm('Replace this browser’s payroll register with this backup?')&&commit(data)){storageIssue='';render();say('Backup restored.');}
  }catch(err){say(err.message||'The backup could not be restored.');}
  el.value='';
 }
});
app.addEventListener('submit',ev=>{
 ev.preventDefault();const f=ev.target;const get=k=>f.elements[k].value;const num=k=>Number(get(k));const next=snapshot(state);
 if(storageIssue){say(storageIssue);return}
 if(f.id==='employeeForm'){
  if(view==='salary'||view==='ctc')return;
  const old=next.people.find(x=>x.id===selected);
  const e={...employeeDefaults,...old,id:old?.id||(globalThis.crypto?.randomUUID?.()??('emp-'+Date.now()+'-'+Math.random().toString(36).slice(2)))};
  for(const k of ['code','name','store','role','pf','esi'])e[k]=get(k).trim();
  e.relief=num('relief');
  e.agencyMode=f.elements.agencyMode?.value??agencyMode(e);
  e.agencyFee=e.agencyMode==='Percentage'?num('agencyFee'):0;
  e.agencyFixed=e.agencyMode==='Fixed'?num('agencyFixed'):0;
  e.gross=resolveSalaryGross(f);
  if(!e.gross){say(salaryStructureIssue(f)||'Enter a valid whole-rupee salary that meets the selected Basic Pay floor.');return}
  const profile=employeePayProfile(f,e.gross);
  e.wageStructure=profile.wageStructure;
  e.customFloor=profile.customFloor;
  delete e.leaveAnnual;
  e.leaveDays=profile.leaveDays;
   e.allowanceAmounts=profile.allowanceAmounts;
  e.salaryPolicy=profile.salaryPolicy;
  e.hraApplicable=profile.hraApplicable;
  if(e.salaryPolicy==='hra-only'){
   e.pfExclusionVerified=profile.pfExclusionVerified;
   e.pfPreviouslyCovered=profile.pfPreviouslyCovered;
   const checkEstimate=calculate({...profile,...readBonusChoice(f)},estimateInputs(profile,state.config,activeMonth),state.config,activeMonth);
   if(checkEstimate.pfExclusionRejected||checkEstimate.esiExclusionRejected){say('Review PF/ESI coverage. The selected exclusion is not supported by the entered wage and membership facts.');return;}
   if(e.pf!=='Excluded')e.pfPreviouslyCovered=true;
  }
  if(old&&old.salaryPolicy!==e.salaryPolicy&&e.salaryPolicy==='hra-only'&&!confirm('Apply this prospective salary revision? Confirm the new salary terms have been agreed and HRA and coverage are genuine. Saved monthly records remain unchanged.'))return;
  delete e.basic;
  for(const k of ['pt','lwf','gratuity'])e[k]=f.elements[k].checked;
  Object.assign(e,readBonusChoice(f));
  if(e.bonusMode==='Enter annual provision'&&(!Number.isFinite(e.bonusAnnual)||e.bonusAnnual<0)){say('Enter a valid annual bonus provision.');return}
  if(!e.name||!e.code){say('Enter the employee’s name and code.');return}
  if(e.kind==='Sample'&&(e.name!=='Sample employee'||e.code!=='DEMO'))e.kind='Employee';
  if(next.people.some(x=>x.id!==e.id&&x.code.toLowerCase()===e.code.toLowerCase())){say('That employee code is already in use.');return}
  if(old)next.people[next.people.indexOf(old)]=e;else next.people.push(e);
  if(commit(next)){navigate('people');say('Employee saved. Open Payroll beside the employee to enter the month.');}
 }
 if(f.id==='payForm'){
  if(!next.people.some(x=>x.id===draft.id)&&!record(draft.id,draft.month)){say('This employee was deleted. New payroll cannot be created.');return;}
  if(datedWageFloorExpired(draft.employee,draft.month,draft.config)){say('The selected wage preset is outside its effective period. Use the verified rate for this month or load updated settings.');return;}
  const inputs=readPay();
   const estimate=calculate(draft.employee,inputs,draft.config,draft.month);
   if(draft.config.auditVersion===12&&draft.employee.gross!==undefined&&(draft.employee.gross<minimumGross(draft.employee,draft.config)||estimate.fixed[0]<Math.max(1,employeeWageFloor(draft.employee,draft.config)))){say('Basic Pay or fixed allowances no longer meet the selected salary structure. Review the employee profile before saving.');return}
   if((estimate.pfExclusionRejected||estimate.esiExclusionRejected||estimate.esiOverrideRejected)&&inputs.reviewed){say('Correct the unsupported PF/ESI exclusion in the employee profile before marking this payroll reviewed.');return;}
   if(estimate.covered&&estimate.esiWage>0&&inputs.esiDays<=0){say('Enter actual ESI wage days before saving.');return}
   if(inputs.responsibilityDays!=null&&inputs.responsibilityDays>inputs.paid){say('Responsibility days cannot exceed paid days.');return;}
   const r={...draft,inputs,updated:new Date().toISOString()};
  const i=next.records.findIndex(x=>x.id===r.id&&x.month===r.month);
  if(i<0)next.records.push(r);else next.records[i]=r;
  if(commit(next)){navigate('register');say('Payroll saved for '+r.employee.name+' · '+monthText(r.month)+'.');}
 }
 if(f.id==='settingsForm'){
  const c=next.config;
  const wageSchedule={from:get('zoneAFrom'),through:get('zoneAThrough'),monthly:zoneAWages.map((_,i)=>num('zoneARate'+i))};
  if(!validZoneASchedule(wageSchedule)){say('Enter four positive monthly rates and a valid effective period.');return}
  c.zoneASchedule=wageSchedule;
  c.caps=incentiveNames.map((_,i)=>num('cap'+i));
  for(const [k] of models)c[k]=num(k);
  c.ptLimits=c.ptLimits.map((_,i)=>num('ptLimit'+i));c.ptRates=c.ptRates.map((_,i)=>num('ptRate'+i));
  if(c.ptLimits.some((v,i)=>i>0&&v<=c.ptLimits[i-1])){say('Enter professional tax thresholds in increasing order.');return}
  if(commit(next)){say('Settings saved. New payroll records use these settings.');}
 }
});
render();

