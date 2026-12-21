'use strict';
function createTracker(now,idleLimit=10000){
 const state={running:false,elapsed:0,pausedByIdle:false,online:0,offline:0,away:false};
 let last=now,input=now;
 function advance(end){
  if(end<last)return;
  const active=Math.max(0,Math.min(end,input+idleLimit)-last);
  state.online+=active;
  state.offline+=end-last-active;
  state.away=end>=input+idleLimit;
  if(state.running||state.pausedByIdle){
   state.elapsed+=active;
   state.pausedByIdle=state.away;
   state.running=!state.away;
  }
  last=end;
 }
 function observe(end,idle){
  const next=end-idle;
  if(next>input+30){
   advance(next);
   input=next;
  }
  advance(end);
 }
 function command(action,time){
  advance(time);
  if(action==='reset'){
   state.running=false;state.elapsed=0;state.pausedByIdle=false
  }else if(action==='pause'){state.running=false;state.pausedByIdle=false}
  else if(action==='start'){
   input=time;state.away=false;state.running=true;state.pausedByIdle=false
  }
 }
 return {state,observe,command};
}
// The countdown uses an absolute deadline and never samples user activity.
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
if(typeof module!=='undefined')module.exports=createTracker;

if(typeof module!=='undefined')module.exports.createPomodoro=createPomodoro;
