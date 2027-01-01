// Item-scoped institutional facts only. No rights inference from discovery or trust.
// An independently reviewed grant is required and rechecked at both queue and publication.
const CMRC_TRAINING_LICENSE="https://www.cittametropolitanaroma.it/note-legali/";
export function ahoCmrcGrant(source,url,now=Date.now()){
  let cfg;try{cfg=JSON.parse(source?.config_json||"{}")}catch{return null}
  const g=cfg?.cmrc_item_grants?.[url];
  if(cfg?.autonomy_format!=="cmrc_training_notice"||cfg?.autonomy_rights_verified!==true||cfg?.autonomy_rights_ref!==CMRC_TRAINING_LICENSE||!g||g.scope!=="institutional_facts_only"||g.license!=="CC-BY-4.0"||!["digital_lab_training_v1","almone_roadmap_v1"].includes(g.format)||g.url!==url||!Number.isFinite(Date.parse(g.expires_at))||Date.parse(g.expires_at)<=now)return null;
  if(ahoCmrcCanonical(url)!==url||!/^https:\/\/(?:www\.)?cittametropolitanaroma\.it\/(?:index\.php\/)?novita\/?$/.test(source?.url||source?.registered_source_url||""))return null;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(g.publication_date)||!Number.isFinite(Date.parse(g.publication_date))||now-Date.parse(g.publication_date)>72*3600000||Date.parse(g.publication_date)>now)return null;
  return g;
}
export async function ahoCmrcFetchTraining(url,fetcher,strip){
  if(ahoCmrcCanonical(url)!==url)throw Error("cmrc_article_url_denied");
  let current=url,response;
  for(let i=0;i<4;i++){
    if(ahoCmrcCanonical(current)!==url)throw Error("cmrc_article_redirect_denied");
    response=await fetcher(current,{redirect:"manual",headers:{"user-agent":"AHO-ROMA/1.0"},signal:AbortSignal.timeout(8000)});
    if(![301,302,303,307,308].includes(response.status))break;
    const loc=response.headers.get("location");if(!loc)throw Error("cmrc_missing_location");current=new URL(loc,current).href;
  }
  if(!response?.ok||!/text\/html/i.test(response.headers.get("content-type")||""))throw Error("cmrc_article_response_invalid");
  const raw=await response.text();if(raw.length>1500000)throw Error("cmrc_article_too_large");
  const fragment=raw.match(/<article\b[^>]*>[\s\S]*?<\/article>/i)?.[0]||raw.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0];
  if(!fragment)throw Error("cmrc_article_missing");
  const title=strip(fragment.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||raw.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||"");
  const clean=strip(fragment.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi," "));
  const date=clean.match(/\bData\s*:\s*(\d{1,2}\s+[a-z]+\s+\d{4})\b/i)?.[1];
  if(!title||!date)throw Error("cmrc_article_date_or_title_missing");
  return {title,date,text:clean,source_url:url};
}
export function ahoCmrcTrainingDraft(detail,grant,normalizedDate,now=Date.now()){
  if(!grant||detail?.source_url!==grant.url||String(normalizedDate||"").slice(0,10)!==grant.publication_date)return null;
  if(grant.format==="almone_roadmap_v1")return ahoCmrcAlmoneDraft(detail,grant,normalizedDate,now);
  if(grant.format!=="digital_lab_training_v1")return null;
  // This format is deliberately narrow; all factual elements must remain present in the primary source.
  const s=(detail.title+" "+detail.text).normalize("NFC").replace(/\s+/g," ");
  const checks=[
    /\bDigital Lab\b/i,/\b20 gennaio 2027\b/i,/\b9:00\b/,/\b16:30\b/,
    /\bAuditorium Palazzo delle Esposizioni\b/i,/\bVia Milano 9a,?\s*Roma\b/i,
    /professionisti/i,/piccole e medie imprese|PMI/i,/gratuit/i,
    /Citt[aà]\s+Metropolitana di Roma Capitale/i,/intelligenza artificiale/i,
    /\b100\b.{0,30}post[io]|post[io].{0,30}\b100\b/i,
    /\b8 mesi\b/i,/\b100 Digital Assessment\b/i,/\b100 Piani di Trasformazione Digitale\b/i,
    /\b20 workshop\b/i,/\b400 ore\b/i,/cybersecurity/i,/gestione dei dati/i,/innovazione organizzativa/i,
    /academy\.maitime\.ai\/digital-lab/i
  ];
  if(!checks.every(re=>re.test(s))||now>=Date.parse("2027-01-20T08:00:00Z"))return null;
  // Factual evidence only; quotations, partner materials, names of individuals and media are omitted.
  const title="Digital Lab: formazione gratuita per imprese e professionisti a Roma";
  const evidence="Digital Lab. Città Metropolitana di Roma Capitale. 20 gennaio 2027. Roma, Auditorium Palazzo delle Esposizioni, via Milano 9a. Orario 9:00–16:30. Formazione gratuita per professionisti e PMI di Roma e provincia. Intelligenza artificiale e digitalizzazione. 100 posti. Durata del progetto circa 8 mesi. Obiettivi: 100 Digital Assessment, 100 Piani di Trasformazione Digitale, almeno 20 workshop e laboratori, 400 ore di consulenza specialistica. Cybersecurity, gestione dei dati e innovazione organizzativa. Iscrizioni: academy.maitime.ai/digital-lab.";
  const summary="Il 20 gennaio 2027 a Roma inizia Digital Lab, un progetto gratuito per professionisti e PMI dell'area metropolitana. Sono previsti 100 posti.";
  const body=[
    "Per chi lavora in proprio o gestisce una piccola impresa nell'area metropolitana di Roma arriva un'occasione di formazione gratuita sull'intelligenza artificiale. A promuovere Digital Lab è la Città Metropolitana di Roma Capitale: un progetto che affianca lo sviluppo di competenze digitali all'analisi dei bisogni delle imprese.",
    "La giornata iniziale è prevista il 20 gennaio 2027, dalle 9:00 alle 16:30, presso l'Auditorium Palazzo delle Esposizioni, in via Milano 9a a Roma. Il percorso si rivolge a professionisti e PMI del territorio. La disponibilità annunciata è di 100 posti.",
    "Il programma, della durata di circa 8 mesi, prevede come obiettivi 100 valutazioni digitali e 100 piani personalizzati di trasformazione, almeno 20 workshop e laboratori e 400 ore destinate alla consulenza specialistica. Tra le materie figurano la sicurezza informatica, la gestione dei dati e l'innovazione organizzativa.",
    "Per informazioni e iscrizioni si può seguire il collegamento indicato nell'avviso istituzionale. Fonte dei dati: Città Metropolitana di Roma Capitale; elaborazione originale AHÓ ROMA (CC BY 4.0 per i dati istituzionali applicabili)."
  ].join("\n\n");
  // License notation is attribution, not an asserted new fact about the event.
  return {detail:{source_url:detail.source_url,title,date:normalizedDate,text:evidence+" Licenza dati: CC BY 4.0. Elaborazione AHÓ ROMA."},proposal:{status:"draft",reason:"cmrc_training_notice",draft:{headline:title,summary,body,valid_from:normalizedDate,valid_until:"2027-01-20T09:00:00+01:00",confidence:95,social_text:title}}};
}

function ahoCmrcAlmoneDraft(detail,grant,normalizedDate,now){
  if(now>=Date.parse("2027-01-02T00:00:00Z"))return null;
  const s=(detail.title+" "+detail.text).normalize("NFC").replace(/\s+/g," ");
  const checks=[/Contratto di Fiume Almone/i,/16 dicembre/i,/Ex Cartiera Latina/i,/Via Appia Antica/i,/Contratti di Fiume Tevere ed Aniene/i,/Segreteria tecnico[ -]+scientifica/i,/Soggetto capofila/i,/cittadini ed associazioni/i,/Ente Parco Regionale dell.Appia Antica/i,/Citt[aà] metropolitana di Roma Capitale/i,/2016/i,/Manifesto di Intenti/i,/3 dicembre/i,/entro marzo 2027/i,/tutela/i,/risorse idriche/i,/rischio idraulico/i,/Documento Strategico/i,/Programma Triennale di Azione 2027-2030/i];
  if(!checks.every(re=>re.test(s)))return null;
  const title="Fiume Almone: il percorso verso un accordo per la tutela del territorio";
  const evidence="Fiume Almone. Roma. Città metropolitana di Roma Capitale. Ente Parco Regionale dell’Appia Antica, capofila. Cittadini e associazioni coinvolti. Contratti di Fiume Tevere ed Aniene: Città metropolitana già soggetto responsabile; supporto operativo al parco tramite la segreteria tecnico-scientifica dei Contratti di Fiume. Manifesto di Intenti del 2016. Comitato di Coordinamento riunito il 3 dicembre 2026. Lavori del Comitato: tutela delle risorse idriche, salvaguardia dal rischio idraulico, valorizzazione del territorio fluviale. Obiettivo entro marzo 2027: firma dell'accordo. Analisi conoscitiva, Documento Strategico e primo Programma Triennale di Azione 2027-2030. Licenza dati: CC BY 4.0. Elaborazione AHÓ ROMA.";
  const summary="Per il fiume Almone a Roma è in preparazione un accordo territoriale: l'obiettivo annunciato è arrivare alla firma entro marzo 2027.";
  const body=[
    "Il fiume Almone è al centro di un percorso di collaborazione tra istituzioni e comunità locali. L’obiettivo annunciato è concludere entro marzo 2027 un accordo dedicato alla tutela dell’acqua e del territorio fluviale. Si tratta di una scadenza programmata, non di un accordo già firmato.",
    "Il parco regionale dell’Appia Antica è capofila del percorso. A sostenerne il lavoro è la Città metropolitana di Roma Capitale, già responsabile dei contratti di fiume del Tevere e dell’Aniene. Il supporto al parco passa attraverso la segreteria tecnico-scientifica. Nel percorso sono coinvolti anche cittadini e associazioni.",
    "Il percorso ha preso avvio nel 2016 con un manifesto di intenti. Il comitato di coordinamento si è riunito il 3 dicembre 2026 e ha definito le tappe per arrivare alla firma. I lavori riguardano la gestione delle risorse idriche, la salvaguardia dal rischio idraulico e la valorizzazione del territorio.",
    "Tra le prossime tappe annunciate figurano un documento strategico e un programma triennale di azione 2027-2030. Fonte dei dati: Città metropolitana di Roma Capitale; elaborazione originale AHÓ ROMA (CC BY 4.0 per i dati istituzionali applicabili)."
  ].join("\n\n");
  return {detail:{source_url:detail.source_url,title,date:normalizedDate,text:evidence},proposal:{status:"draft",reason:"cmrc_training_notice",draft:{headline:title,summary,body,valid_from:normalizedDate,valid_until:null,confidence:95,social_text:title}}};
}
