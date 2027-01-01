// AHÓ ROMA only. Discovery adapter; never grants rights or queues publishing.
const CMRC_HOST="cittametropolitanaroma.it";
export function ahoCmrcCanonical(href){
  try{
    const u=new URL(href,"https://"+CMRC_HOST+"/novita");
    if(u.protocol!=="https:"||u.username||u.password||u.port||u.hostname.replace(/^www\./,"")!==CMRC_HOST)return null;
    const path=u.pathname.replace(/^\/index\.php(?=\/novita\/)/,"").replace(/\/$/,"");
    if(!/^\/novita\/[a-z0-9][a-z0-9-]{5,250}$/.test(path))return null;
    if(/(?:^|-)(?:graduatoria|graduatorie|esiti|ammessi|idonei|nominativi|convocazioni|elenco)(?:-|$)/.test(path.slice("/novita/".length)))return null;
    return "https://"+CMRC_HOST+path;
  }catch{return null;}
}
export function ahoCmrcDiscovery(html,source,strip){
  if(typeof html!=="string"||html.length>2000000||typeof strip!=="function")throw Error("cmrc_input_invalid");
  if(!/^https:\/\/(?:www\.)?cittametropolitanaroma\.it\/(?:index\.php\/)?novita\/?$/.test(source?.url||""))throw Error("cmrc_source_mismatch");
  const results=[],seen=new Set();
  for(const m of html.matchAll(/<a\b[^>]*\shref\s*=\s*(["'])([^"']+)\1[^>]*>([\s\S]*?)<\/a>/gi)){
    const url=ahoCmrcCanonical(m[2]);if(!url||seen.has(url))continue;
    const title=strip(m[3]).replace(/\s+/g," ").trim();
    // Only public service topics; no lists of persons, sensitive items or quotes.
    const granted=typeof ahoCmrcGrant==="function"&&!!ahoCmrcGrant(source,url);
    if(title.length<15||title.length>220||(!granted&&!/\b(?:bibliotec\w*|viabilit\w*|scuol\w*|concors\w*|servizi\w*|trasport\w*|lavori|mobilit\w*)\b/i.test(title)))continue;
    if(/\b(?:graduatori\w*|esit\w*|ammess\w*|idone\w*|nominativ\w*|convocazion\w*|elenc\w*|incidente|vittim\w*|minori|sanitari\w*)\b|@/i.test(title)||(!granted&&/[“”]/.test(title)))continue;
    seen.add(url);
    results.push({external_id:url,source_url:url,title,text:"Avviso istituzionale: consultare il dettaglio ufficiale.",date:null,raw:{rights_preflight:{status:"held",license_candidate:"CC-BY-4.0",license_ref:"https://www.cittametropolitanaroma.it/note-legali/",item_rights_verified:false,reason:"item_review_and_privacy_required"},discovery_only:true}});
    if(results.length>=20)break;
  }
  return results;
}
