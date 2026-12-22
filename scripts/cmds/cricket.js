const axios=require("axios");
const LEAGUES=[["8039","World Cup"],["8048","IPL"],["8043","Sheffield Shield"],["8052","County Championship"],["8050","Big Bash"],["8049","PSL"]];
module.exports={config:{name:"cricket",version:"1.0",author:"Excited OVI",countDown:15,role:0,category:"info",description:{en:"Live/recent cricket scores (ESPN)"},guide:{en:"{pn}"}},
onStart:async({message})=>{
 try{
  let lines=[];
  for(const [id,name] of LEAGUES){
   try{const {data}=await axios.get(`https://site.api.espn.com/apis/site/v2/sports/cricket/${id}/scoreboard`,{timeout:12000});
    for(const ev of (data.events||[])){
     const comp=(ev.competitions||[])[0]||{};const status=(ev.status&&ev.status.type&&(ev.status.type.detail||ev.status.type.description))||"";
     const teams=(comp.competitors||[]).map(c=>{const tn=(c.team&&(c.team.shortDisplayName||c.team.displayName))||"?";return c.score?`${tn} ${c.score}`:tn;}).join(" vs ");
     if(teams&&!/TBC/.test(teams))lines.push(`🏏 ${name}\n${teams}${status?`\n   ${status}`:""}`);
    }}catch(e){}
  }
  if(!lines.length)return message.reply("🏏 এখন কোনো live/recent cricket match-এর score পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করো।");
  return message.reply("🏏 Cricket score\n━━━━━━━━━━━━━━\n"+lines.slice(0,8).join("\n\n"));
 }catch(e){return message.reply("😔 এখন cricket score আনা যাচ্ছে না।");}}};
