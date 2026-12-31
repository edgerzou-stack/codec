'use strict';
// One trace supplies every view, including seeking, event boundaries and the port history.
function liveExample(key,v,summaryOnly=false){
  const n=Number(key.split('/')[0]);
  const [calculate,replay]=[1,11,19,21].includes(n)?[calcEntropy,replayEntropy]:
    [8,9,10,20].includes(n)?[calcCore,replayCore]:[5,12,13,14,15,16,17,18].includes(n)?
      [calcSchedule,replaySchedule]:[calcFront,replayFront];
  const calc=calculate(key,v);
  const explain=[1,11,19,21].includes(n)?teachSyntax:[8,9,10,20].includes(n)?teachMatrix:
    n===7?teachRate:[5,12,13,14,15,16,17,18].includes(n)?teachOrder:teachPixels;
  const story=explain(key,v,calc);
  if(summaryOnly)return {question:calc.title,given:calc.input,rule:calc.rule,solution:calc.result,story};
  const trace=replay(key,v,calc);
  const steps=[],events=[],prior=[];
  let index=-1;
  trace.ticks.forEach(({step,events:active},t)=>{
    if(index!==step){
      const [label,formula]=calc.steps[step];
      steps.push([t,label,formula]);
      index=step;
    }
    for(const [lane,value,detail,state] of active){
      const old=prior[lane];
      if(old&&old[1]===t&&old[3]===String(value)&&old[4]===detail&&old[5]===state){
        old[1]++;
      }else{
        prior[lane]=[t,t+1,lane,String(value),detail,state];
        events.push(prior[lane]);
      }
    }
  });
  return {story,title:calc.title,question:calc.title,given:calc.input,rule:calc.rule,solution:calc.result,
    note:trace.note,nodes:trace.lanes,steps,events,trace};
}
if(typeof module!=='undefined')module.exports=liveExample;
