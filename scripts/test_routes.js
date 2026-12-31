const assert=require('node:assert/strict');
const {elasticTrace}=require('../lab/reader.js');
for(let n=3;n<=7;n++){
  for(const gate of [false,true]){
    const frames=elasticTrace(n,gate);
    assert.equal(frames.length,n+7+(gate?2:0));
    for(const [t,f] of frames.entries()){
      const valid=f.slots.filter(Boolean);
      assert.equal(f.issued,valid.length+f.sent.length);
      assert.equal([...f.sent,...valid.reverse()].join(''),'ABCDEF'.slice(0,f.issued));
      if(t+1<frames.length){
        for(let i=0;i<n;i++){
          if(!f.ready[i])assert.equal(f.slots[i],frames[t+1].slots[i]);
        }
      }
    }
    assert.equal(frames.at(-1).sent.join(''),'ABCDEF');
  }
}
