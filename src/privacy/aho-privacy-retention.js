// AHÓ ROMA retention policy proposal; never apply to other projects or without a documented GO.
// Held/open/approved content and media are intentionally excluded from automatic deletion.
export const AHO_RETENTION_POLICY="aho-retention-20261231-v1";
export const AHO_RETENTION_RULES=Object.freeze([
  ["expired_admin_sessions","la_admin_sessions","expires_at<=CURRENT_TIMESTAMP"],
  ["expired_admin_codes","la_admin_login_codes","expires_at<=CURRENT_TIMESTAMP AND created_at<datetime('now','-1 day')"],
  ["unverified_or_rejected_submissions_without_media","la_submissions","status IN ('pending_email','rejected') AND content_id IS NULL AND created_at<datetime('now','-30 days') AND (status='rejected' OR expires_at<=CURRENT_TIMESTAMP) AND CASE WHEN json_valid(payload_json) THEN NOT EXISTS (SELECT 1 FROM json_tree(payload_json) WHERE lower(COALESCE(key,'')) LIKE '%image%' OR lower(COALESCE(key,'')) LIKE '%media%' OR lower(COALESCE(key,'')) LIKE '%attach%') ELSE 0 END"],
  ["resolved_reports","la_reports","status IN ('resolved','auto_resolved') AND resolved_at IS NOT NULL AND resolved_at<datetime('now','-90 days')"],
  ["closed_test_ad_orders","la_ad_orders","status IN ('rejected','cancelled') AND updated_at<datetime('now','-90 days')"]
]);
export async function ahoRetentionMaintenance(env){
  const expected=env?.AHO_EDITORIAL_QUEUE==="preview"?"3ecc563f-a959-45e6-8f37-d3d1e9c7e44c":env?.AHO_EDITORIAL_QUEUE==="live"?"1c083f00-443c-4f86-9dae-fca94c9b616b":null;
  if(!expected||env.AHO_EDITORIAL_DATABASE!==expected||env.AHO_PRIVACY_RETENTION_GO!==AHO_RETENTION_POLICY)return {status:"disabled"};
  if(env.AHO_PRIVACY_TRANSFER_GO!=="documented-v1")return {status:"disabled"};
  const result=await env.DB.batch(AHO_RETENTION_RULES.map(([,table,filter])=>env.DB.prepare("DELETE FROM "+table+" WHERE "+filter)));
  return {status:"completed",counts:Object.fromEntries(AHO_RETENTION_RULES.map(([name],i)=>[name,Number(result[i]?.meta?.changes||0)]))};
}
