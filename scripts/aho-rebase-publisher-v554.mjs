// Rebase only the reviewed autonomous publisher onto the authentic v554 bundle.
// Candidate only: privacy/rights GO is not granted by building this file.
// Current format: CIE notices only. CMRC /novita/ is a candidate for a separate validated adapter;
// https://www.cittametropolitanaroma.it/note-legali/ contains CC BY 4.0 and restrictive clauses;
// do not automatically authorize third-party material, images, personal data or ambiguous items.
// No deployment, binding changes or D1 writes are performed by this script.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
export function applyAho554Publisher(source,services,stage) {
  const replace=(old,next)=>{if(source.split(old).length!==2)throw Error('anchor mismatch: '+old.slice(0,100));source=source.replace(old,()=>next);};
  if(!source.includes('const autoOfficial=false;')||/function ahoAutonomyPermission\s*\(/.test(source))throw Error('unsafe base');
  const start='async function autoPublishRecentOfficial(env,now=new Date()){';
  const end='\nasync function tick(env, reviewedBudgetMs = 20000) {';
  const a=source.indexOf(start), b=source.indexOf(end,a);
  if(a<0||b<0||source.indexOf(start,a+start.length)!==-1||!source.slice(a,b).includes('await processIngest(env,Number(row.id))'))throw Error('legacy scan anchor');
  const staged=stage.replace(/^export /gm,'').replace('now=Date.now()){','now=Date.now(),slot=null){').replace('JSON.stringify(plan.payload)','JSON.stringify({...plan.payload,automation_run_id:slot})');
  if(!staged.includes('automation_run_id:slot')||!staged.includes('slot=null)'))throw Error('stage slot anchor');
  const scan=`async function autoPublishRecentOfficial(env, now=new Date(), slot=null){
    const counts={slot,candidates:0,queued:0,held:0,errors:0,status:"go_disabled"};
    if(!slot||env.AHO_AUTONOMY_GO!=="legal-applicative-v1")return counts;
    counts.status="review_only";
    const q=await env.DB.prepare("SELECT i.*,s.trust_level,s.usage_policy,s.source_type,s.active,s.config_json,s.url AS registered_source_url FROM la_ingest i JOIN la_sources s ON s.id=i.source_id WHERE i.status='held' AND i.content_id IS NULL AND s.active=1 AND s.usage_policy='discovery' AND s.source_type='official' AND s.trust_level>=90 AND CASE WHEN json_valid(s.config_json) THEN json_extract(s.config_json,'$.autonomy_rights_verified')=1 AND json_extract(s.config_json,'$.autonomy_format')='cie_service_notice' ELSE 0 END AND datetime(i.original_date)>=datetime('now','-72 hours') AND NOT EXISTS(SELECT 1 FROM la_jobs j WHERE j.job_type='editorial_reviewed_publish' AND j.entity_id=i.id) ORDER BY i.original_date DESC,i.id DESC LIMIT 2").all();
    for(const row of q.results||[]){
      counts.candidates++;
      try{
        if(!ahoAutonomyPermission(env,row)||!/^https:\\/\\/(?:www\\.)?comune\\.roma\\.it\\/web\\/it\\/informazione-di-servizio\\.page\\?contentId=IDS\\d+$/.test(row.source_url)){counts.held++;continue;}
        const detail=await fetchArticleDetails(row.source_url);
        if(detail.source_url!==row.source_url||!detail.date||typeof detail.text!=="string"||detail.text.length<300){counts.held++;continue;}
        const record={title:normalizeSpace(detail.title),text:detail.text,source_url:row.source_url,original_date:normalizeSourceDate(detail.date),area_id:row.detected_area,category_id:row.detected_category};
        const geo=await classifyGeo(env.DB,{...record,area_id:null},null);record.geo_confidence=geo.confidence;
        if(!record.area_id||geo.reason==="ambiguous"||Number(geo.area_id)!==Number(row.detected_area)){counts.held++;continue;}
        const fp=await fingerprint(record),existing=await findExisting(env.DB,fp,record);
        if(existing){counts.held++;continue;}
        const proposal=ahoBuildServiceDraft(record,detail);
        if(!proposal.draft||proposal.reason!=="cie_service_notice"){counts.held++;continue;}
        const g=proposal.draft,gates={risk:riskGate(record,Number(row.trust_level)),value:valueGate(record),editorial:editorialDraftGate(record.text,g),facts:factGate(record,g),expiry:ahoEventExpiryGate(g.valid_until?"event":"news",g.headline,record.title+" "+record.text,g.valid_until,null)};
        const result=await ahoStageReviewedAutonomy(env,row,record,detail,proposal,gates,existing,sha256,normalizeSourceDate,now.valueOf(),slot);
        if(result.status==="queued"){counts.queued++;}else counts.held++;
      }catch{counts.errors++;}
    }
    counts.status="completed";return counts;
  }`;
  source=source.slice(0,a)+services.replace(/^export /gm,'')+'\n'+staged+'\n'+scan+source.slice(b);
  replace('async function tick(env, reviewedBudgetMs = 20000) {','async function tick(env, reviewedBudgetMs = 20000, autonomySlot = null) {');
  replace('else await tick(env,120000);','else await tick(env,120000,slot);');
  replace('const counts=await autoPublishRecentOfficial(env);\n    if(counts.published||counts.rejected)await log(env.DB,"info","auto_publish_recent_official","Recent official items processed",counts);','const counts=await autoPublishRecentOfficial(env,new Date(),autonomySlot);\n    if(autonomySlot)await log(env.DB,"info","aho_autonomy_editorial_cycle","Reviewed editorial gate completed",counts);\n    if(counts.queued>0)await drainReviewedEditorialQueue(env,Math.min(reviewedBudgetMs,10000));');
  const p='  if (!row || !safeJson(row.raw_payload, {}).editorial_queue_v1 || row.content_hash !== p.expected_ingest_hash) throw new Error("editorial_ingest_mismatch");';
  replace(p,p+'\n  if(p.origin==="aho-deterministic-v1"||safeJson(row.raw_payload,{}).autonomy_v1){const src=await env.DB.prepare("SELECT active,source_type,usage_policy,trust_level,config_json FROM la_sources WHERE id=?").bind(row.source_id).first();if(p.origin!=="aho-deterministic-v1"||!safeJson(row.raw_payload,{}).autonomy_v1||!ahoAutonomyPermission(env,src))throw new Error("autonomy_revoked_or_unapproved");}');
  return source;
}
export function applyAhoCmrcDiscovery(source,adapter){
  const replace=(old,next)=>{if(source.split(old).length!==2)throw Error('CMRC anchor mismatch');source=source.replace(old,()=>next);};
  if(createHash('sha256').update(adapter).digest('hex')!=='41096f33223c5fa43854d58f9f94b1476a53353e9242e60bcf4f9ef21f1c8734')throw Error('CMRC adapter hash mismatch');
  replace('function parseHtml(text, source) {\n  const cfg = safeJson(source.config_json, {});',adapter.replace(/^export /gm,'')+'\nfunction parseHtml(text, source) {\n  const cfg = safeJson(source.config_json, {});\n  if(cfg.adapter==="aho_cmrc_discovery_v1"){if(source.usage_policy!=="discovery")throw Error("cmrc_discovery_only");return ahoCmrcDiscovery(text,source,stripTags); }');
  replace('async function fetchSource(source) {\n  let current = String(source.url);','async function fetchSource(source) {\n  const cmrc = safeJson(source.config_json,{}).adapter==="aho_cmrc_discovery_v1";\n  let current = String(source.url);');
  replace('    if (!safeSourceUrl(current)) throw new Error("source_url_blocked");','    if (!safeSourceUrl(current)) throw new Error("source_url_blocked");\n    if(cmrc&&!/^https:\\/\\/(?:www\\.)?cittametropolitanaroma\\.it\\/(?:index\\.php\\/)?novita\\/?$/.test(current))throw Error("cmrc_redirect_denied");');
  return source;
}

export function applyAhoPrivacyRetention(source,retention){
  const replace=(old,next)=>{if(source.split(old).length!==2)throw Error('privacy anchor mismatch');source=source.replace(old,()=>next);};
  if(createHash('sha256').update(retention).digest('hex')!=='46b4180be29beb4544dc2531841dc1d38aa1746940881071fba6d6aa58b14024')throw Error('retention hash mismatch');
  replace('async function maintenance(env) {',retention.replace(/^export /gm,'')+'\nasync function maintenance(env) {');
  replace('  await env.DB.prepare(\n    "INSERT INTO la_settings(key,value) VALUES(\'maintenance_heartbeat\',CURRENT_TIMESTAMP)', '  const privacyMaintenance=await ahoRetentionMaintenance(env);\n  if(privacyMaintenance.status==="completed")await log(env.DB,"info","aho_privacy_retention","Approved retention policy executed",privacyMaintenance);\n  await env.DB.prepare(\n    "INSERT INTO la_settings(key,value) VALUES(\'maintenance_heartbeat\',CURRENT_TIMESTAMP)');
  replace('if(env?.AHO_AUTONOMY_GO!=="legal-applicative-v1")return false;', 'if(env?.AHO_AUTONOMY_GO!=="legal-applicative-v1"||env.AHO_PRIVACY_RETENTION_GO!==AHO_RETENTION_POLICY||env.AHO_PRIVACY_TRANSFER_GO!=="documented-v1")return false;');
  return source;
}

export function applyAhoCmrcPublisher(source,publisher){
  const replace=(old,next)=>{if(source.split(old).length!==2)throw Error('CMRC publisher anchor mismatch: '+old.slice(0,100));source=source.replace(old,()=>next);};
  if(createHash('sha256').update(publisher).digest('hex')!=='41d41f478091fdd0b8ec763712e804b4eb4520314f315ba4d8481f5b1075b248')throw Error('CMRC publisher hash mismatch');
  replace('async function autoPublishRecentOfficial(env, now=new Date(), slot=null){',publisher.replace(/^export /gm,'')+'\nasync function autoPublishRecentOfficial(env, now=new Date(), slot=null){');
  replace('cfg.autonomy_format==="cie_service_notice";','["cie_service_notice","cmrc_training_notice"].includes(cfg.autonomy_format);');
  replace('if(proposal?.reason!=="cie_service_notice"||existing','if(!["cie_service_notice","cmrc_training_notice"].includes(proposal?.reason)||existing');
  replace('if(typeof source.url!=="string"||!/^https:\\/\\/(?:www\\.)?comune\\.roma\\.it\\//i.test(source.url))return hold("registered_source_mismatch");','if(proposal.reason==="cmrc_training_notice"){if(!ahoCmrcGrant(source,row.source_url,now))return hold("cmrc_item_rights_denied");}else if(typeof source.url!=="string"||!/^https:\\/\\/(?:www\\.)?comune\\.roma\\.it\\//i.test(source.url))return hold("registered_source_mismatch");');
  replace("json_extract(s.config_json,'$.autonomy_format')='cie_service_notice' ELSE 0 END AND datetime(i.original_date)>=datetime('now','-72 hours')", "((json_extract(s.config_json,'$.autonomy_format')='cie_service_notice' AND datetime(i.original_date)>=datetime('now','-72 hours')) OR (json_extract(s.config_json,'$.autonomy_format')='cmrc_training_notice' AND EXISTS (SELECT 1 FROM json_each(s.config_json,'$.cmrc_item_grants') WHERE key=i.source_url AND datetime(json_extract(value,'$.expires_at'))>datetime('now')))) ELSE 0 END");
  replace('if(!ahoAutonomyPermission(env,row)||!/^https:\\/\\/(?:www\\.)?comune\\.roma\\.it\\/web\\/it\\/informazione-di-servizio\\.page\\?contentId=IDS\\d+$/.test(row.source_url)){counts.held++;continue;}\n        const detail=await fetchArticleDetails(row.source_url);',
          'if(!ahoAutonomyPermission(env,row)){counts.held++;continue;}\n        const isCmrc=safeJson(row.config_json,{}).autonomy_format==="cmrc_training_notice";\n        let detail,built=null;\n        if(isCmrc){const grant=ahoCmrcGrant(row,row.source_url,now.valueOf());if(!grant){counts.held++;continue;}const page=await ahoCmrcFetchTraining(row.source_url,fetch,stripTags);built=ahoCmrcTrainingDraft(page,grant,normalizeSourceDate(page.date),now.valueOf());if(!built){counts.held++;continue;}detail=built.detail;}else{if(!/^https:\\/\\/(?:www\\.)?comune\\.roma\\.it\\/web\\/it\\/informazione-di-servizio\\.page\\?contentId=IDS\\d+$/.test(row.source_url)){counts.held++;continue;}detail=await fetchArticleDetails(row.source_url);}');
  replace('const geo=await classifyGeo(env.DB,{...record,area_id:null},null);record.geo_confidence=geo.confidence;', 'const city=isCmrc?await env.DB.prepare("SELECT id FROM la_areas WHERE slug=\'roma\' AND kind=\'city\' AND active=1").first():null;\n        const geo=isCmrc?(city&&Number(city.id)===Number(row.detected_area)&&/\\bRoma\\b/.test(detail.text)?{area_id:city.id,confidence:100,reason:"verified_city"}:{area_id:null,confidence:0,reason:"ambiguous"}):await classifyGeo(env.DB,{...record,area_id:null},null);record.geo_confidence=geo.confidence;');
  replace('const proposal=ahoBuildServiceDraft(record,detail);\n        if(!proposal.draft||proposal.reason!=="cie_service_notice")','const proposal=isCmrc?built.proposal:ahoBuildServiceDraft(record,detail);\n        if(!proposal.draft||!["cie_service_notice","cmrc_training_notice"].includes(proposal.reason))');
  replace('SELECT active,source_type,usage_policy,trust_level,config_json FROM la_sources WHERE id=?','SELECT url,active,source_type,usage_policy,trust_level,config_json FROM la_sources WHERE id=?');
  replace('||!ahoAutonomyPermission(env,src))throw new Error("autonomy_revoked_or_unapproved");','||!ahoAutonomyPermission(env,src)||(ahoCmrcCanonical(row.source_url)===row.source_url&&!ahoCmrcGrant(src,row.source_url)))throw new Error("autonomy_revoked_or_unapproved");');
  replace('if (!hosts.has(host(row.source_url)) || host(row.source_url) !== host(row.registered_source_url)', 'if ((!(hosts.has(host(row.source_url)) || (host(row.source_url)==="cittametropolitanaroma.it"&&p.origin==="aho-deterministic-v1"&&safeJson(row.raw_payload,{}).autonomy_v1))) || host(row.source_url) !== host(row.registered_source_url)');
  // Exact-grant discovery is now handled inside the adapter. Queue at most one new item per slot.
  replace('if(result.status==="queued"){counts.queued++;}else counts.held++;','if(result.status==="queued"){counts.queued++;break;}else counts.held++;');
  return source;
}

const [input,output]=process.argv.slice(2);
if(input&&output){const original=readFileSync(input);if(createHash('sha256').update(original).digest('hex')!=='7da7ae39b9d706d49cf0963228147b7e233a2fd19869704f41e9f44ab4015d5e')throw Error('v554 baseline hash required');const services=readFileSync(new URL('../src/editorial/local-service-draft.js',import.meta.url),'utf8'),stage=readFileSync(new URL('../src/editorial/autonomy-stage.js',import.meta.url),'utf8');if(createHash('sha256').update(services).digest('hex')!=='d4afab6d16fe1277e3ae1fb525a064de17dacb0f0c2b6a76564c61e08f990c37'||createHash('sha256').update(stage).digest('hex')!=='22ebada721ce3f5d88f618d28eb9974396ae4495f96d68f8d1f348d32e4f5bb7')throw Error('reviewed modules hash mismatch');const candidate=applyAhoCmrcPublisher(applyAhoPrivacyRetention(applyAhoCmrcDiscovery(applyAho554Publisher(original.toString('utf8'),services,stage),readFileSync(new URL('../src/sources/aho-cmrc-discovery.js',import.meta.url),'utf8')),readFileSync(new URL('../src/privacy/aho-privacy-retention.js',import.meta.url),'utf8')),readFileSync(new URL('../src/editorial/aho-cmrc-training.js',import.meta.url),'utf8'));writeFileSync(output,candidate,{flag:'wx'});console.log(createHash('sha256').update(candidate).digest('hex'));}
