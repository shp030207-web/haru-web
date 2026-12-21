'use strict';
// Use timestamps so throttled background callbacks never lose elapsed time.
function createStopwatch(saved){
 const state={elapsed:0,running:false,at:0};
 if(saved&&Number.isFinite(saved.elapsed)&&saved.elapsed>=0&&Number.isFinite(saved.at)&&typeof saved.running==='boolean'){
  state.elapsed=saved.elapsed;state.running=saved.running;state.at=saved.at
 }
 function elapsed(now){
  return state.elapsed+(state.running?Math.max(0,now-state.at):0)
 }
 function command(action,now){
  if(action==='start'&&!state.running){
   state.at=now;state.running=true
  }else if(action==='pause'&&state.running){
   state.elapsed=elapsed(now);state.running=false
  }else if(action==='reset'){
   state.elapsed=0;state.at=0;state.running=false
  }
 }
 return {state,elapsed,command}
}
function createPomodoro(saved){
 const state={rest:false,remaining:1500000,deadline:null,...saved};
 function duration(){return (state.rest?5:25)*60000}
 function remaining(now){
  return state.deadline===null?state.remaining:Math.max(0,state.deadline-now)
 }
 function command(action,now){
  const left=remaining(now);
  if(action==='reset'){
   state.deadline=null;state.remaining=duration()
  }else if(action==='next'&&left===0){
   state.rest=!state.rest;state.deadline=null;state.remaining=duration()
  }else if(action==='pause'){
   state.remaining=left;state.deadline=null
  }else if(action==='start'&&left>0&&state.deadline===null){
   state.deadline=now+left
  }
 }
 return {state,remaining,command,duration};
}
if(typeof module!=='undefined')module.exports={createStopwatch,createPomodoro};
