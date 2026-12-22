(() => {
  const cfg = window.REPORT_CONFIG;
  const rows = window.KEYWORD_DATA || [];
  const history = window.SEARCH_HISTORY || [];
  const $ = (id) => document.getElementById(id);
  const fmt = new Intl.NumberFormat(cfg.locale, { notation: "compact", maximumFractionDigits: 1 });
  const exact = new Intl.NumberFormat(cfg.locale);

  document.documentElement.style.setProperty("--accent", cfg.brand.accent);
  document.documentElement.style.setProperty("--bg", cfg.brand.background);
  document.documentElement.style.setProperty("--panel", cfg.brand.panel);
  document.documentElement.style.setProperty("--text", cfg.brand.text);
  $("clientName").textContent = `Cliente: ${cfg.client}`;
  $("sourcePeriod").textContent = cfg.sourcePeriod;
  $("reportDate").textContent = new Intl.DateTimeFormat(cfg.locale, { month: "long", year: "numeric" }).format(new Date());

  const includes = (text, words) => words.some(word => text.includes(word));
  function classify(keyword) {
    const k = keyword.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (includes(k,["cerca de mi","bogota","medellin","cali","barranquilla","cartagena","santa marta","armenia","pereira","bucaramanga","colombia","chapinero","suba"])) return "local";
    if (includes(k,["domicilio","envio","enviar","comprar","precio","tienda","floristeria","floreria"])) return "transactional";
    if (includes(k,["cumple","madre","amor","aniversario","funebre","condolencia","grado","boda","mujer","novia","san valentin","ocasiones"])) return "occasion";
    return "informational";
  }
  function cluster(keyword) {
    const k = keyword.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (includes(k,["cerca","bogota","medellin","cali","barranquilla","cartagena","santa marta","armenia","pereira","bucaramanga","chapinero","suba"])) return "Local y ciudades";
    if (includes(k,["domicilio","envio","enviar","delivery"])) return "Entrega a domicilio";
    if (includes(k,["cumple","madre","amor","aniversario","funebre","condolencia","grado","boda","san valentin"])) return "Ocasiones";
    if (includes(k,["rosa","orquidea","girasol","tulipan","lirio","hortensia","clavel"])) return "Tipos de flores";
    if (includes(k,["ramo","arreglo","bouquet","caja"])) return "Ramos y arreglos";
    return "Floristería y guías";
  }
  const intentNames = {local:"Local",transactional:"Transaccional",occasion:"Ocasión",informational:"Informacional"};
  const asset = {local:"SEO en colección",transactional:"Colección Shopify",occasion:"Colección + guía",informational:"Artículo de apoyo"};
  const scored = rows.map(r => {
    const intent = classify(r.keyword);
    const yoy = parseFloat(String(r.yoy).replace("%","")) || 0;
    const intentWeight = {transactional:28,local:26,occasion:20,informational:10}[intent];
    const score = Math.min(100, Math.round(Math.log10(r.volume + 1) * 14 + intentWeight + Math.max(-8, Math.min(12, yoy / 4)) + (r.bidHigh > 5000 ? 8 : r.bidHigh > 2500 ? 4 : 0)));
    return {...r,intent,cluster:cluster(r.keyword),score,yoyNumber:yoy};
  }).sort((a,b) => b.score-a.score || b.volume-a.volume);

  const totalVolume = rows.reduce((sum,r)=>sum+r.volume,0);
  const highIntentRows = scored.filter(r=>["local","transactional"].includes(r.intent));
  const localVolume = scored.filter(r=>r.intent==="local").reduce((sum,r)=>sum+r.volume,0);
  $("totalKeywords").textContent = exact.format(rows.length);
  $("rowCountSide").textContent = exact.format(rows.length);
  $("totalVolume").textContent = fmt.format(totalVolume);
  $("highIntent").textContent = exact.format(highIntentRows.length);
  $("localDemand").textContent = fmt.format(localVolume);

  const clusterDescriptions = {
    "Local y ciudades":"Reforzar cobertura, disponibilidad y señales locales dentro de la estructura actual de Shopify.",
    "Entrega a domicilio":"Resolver disponibilidad, tiempos, zonas, confianza y condiciones de entrega.",
    "Ocasiones":"Conectar el motivo emocional con colecciones y recomendaciones de compra.",
    "Tipos de flores":"Crear hubs por especie, significado, disponibilidad y cuidado.",
    "Ramos y arreglos":"Ordenar formatos de producto y diferencias entre opciones.",
    "Floristería y guías":"Consolidar marca, términos generales y contenidos de autoridad."
  };
  const grouped = Object.keys(clusterDescriptions).map(name=>{
    const list=scored.filter(r=>r.cluster===name); return {name,list,volume:list.reduce((s,r)=>s+r.volume,0)};
  }).sort((a,b)=>b.volume-a.volume);
  const maxCluster=Math.max(...grouped.map(g=>g.volume));
  $("clusterGrid").innerHTML=grouped.map(g=>`<article class="cluster"><div class="cluster-head"><h3>${g.name}</h3><span class="volume">${fmt.format(g.volume)} búsq./mes</span></div><div class="cluster-bar"><i style="width:${Math.max(4,g.volume/maxCluster*100)}%"></i></div><p>${clusterDescriptions[g.name]}</p><small>${exact.format(g.list.length)} keywords · ${g.list[0]?.keyword || "—"}</small></article>`).join("");

  const cloudColors={local:"#830ae5",transactional:"#00b1ff",occasion:"#f200ff",informational:"#6f6878"};
  let cloudIntent="all";
  function renderCloud(){
    const source=scored.filter(r=>cloudIntent==="all"||r.intent===cloudIntent).slice(0,45);
    const max=Math.max(...source.map(r=>r.volume),1), min=Math.min(...source.map(r=>r.volume),0);
    $("wordCloud").innerHTML=source.map(r=>{const size=12+Math.sqrt((r.volume-min)/(max-min||1))*25;return `<button class="cloud-word" data-keyword="${r.keyword.replace(/"/g,'&quot;')}" style="font-size:${size}px;color:${cloudColors[r.intent]}" title="${intentNames[r.intent]} · ${exact.format(r.volume)} búsquedas/mes">${r.keyword}</button>`;}).join("");
    $("cloudFilters").innerHTML=[["all","Todas"],...Object.entries(intentNames)].map(([key,label])=>`<button data-intent="${key}" class="${cloudIntent===key?'active':''}">${label}</button>`).join("");
    $("cloudFilters").querySelectorAll("button").forEach(button=>button.addEventListener("click",()=>{cloudIntent=button.dataset.intent;renderCloud();}));
    $("wordCloud").querySelectorAll("button").forEach(button=>button.addEventListener("click",()=>showSimilar(button.dataset.keyword)));
  } renderCloud();

  const visualBoard=document.createElement("div");
  visualBoard.className="visual-dashboard";
  document.querySelector(".explainer-grid").after(visualBoard);
  const intentStats=Object.keys(intentNames).map(intent=>{const list=scored.filter(r=>r.intent===intent);return {intent,count:list.length,volume:list.reduce((s,r)=>s+r.volume,0)};});
  const maxIntentVolume=Math.max(...intentStats.map(d=>d.volume));
  const scatterRows=scored.slice(0,60), scatterW=600, scatterH=250;
  const maxVol=Math.max(...scatterRows.map(r=>r.volume));
  visualBoard.innerHTML=`<article class="intent-visual"><div class="visual-title"><div><small>Lectura por intención</small><h3>¿Qué quieren resolver las personas?</h3></div><p>El largo de cada barra representa demanda mensual. El número indica cuántas frases fueron clasificadas.</p></div><div class="intent-bars">${intentStats.map(d=>`<button data-intent="${d.intent}"><span><i style="background:${cloudColors[d.intent]}"></i>${intentNames[d.intent]} <b>${exact.format(d.count)} keywords</b></span><em><i style="width:${d.volume/maxIntentVolume*100}%;background:${cloudColors[d.intent]}"></i></em><strong>${fmt.format(d.volume)} búsq./mes</strong></button>`).join("")}</div></article><article class="scatter-card"><div class="visual-title"><div><small>Volumen vs. prioridad</small><h3>Oportunidades que combinan escala e intención</h3></div><p>Cada círculo es una keyword. Más a la derecha significa mayor prioridad; más arriba, mayor volumen.</p></div><svg viewBox="0 0 ${scatterW} ${scatterH}" role="img" aria-label="Gráfico de volumen y prioridad">${scatterRows.map(r=>`<circle cx="${30+r.score/100*(scatterW-55)}" cy="${scatterH-25-Math.sqrt(r.volume/maxVol)*(scatterH-50)}" r="${4+Math.sqrt(r.volume/maxVol)*8}" fill="${cloudColors[r.intent]}" opacity=".72"><title>${r.keyword}: prioridad ${r.score}, ${exact.format(r.volume)} búsquedas/mes</title></circle>`).join("")}<text x="30" y="242">Menor prioridad</text><text x="500" y="242">Mayor prioridad</text></svg></article><article id="similarExplorer" class="similar-explorer"><div><small>Explorador de términos similares</small><h3>Selecciona una palabra de la nube</h3><p>Verás otras búsquedas del mismo territorio temático para entender cómo agrupar contenidos y productos.</p></div></article>`;
  visualBoard.querySelectorAll(".intent-bars button").forEach(button=>button.addEventListener("click",()=>{cloudIntent=button.dataset.intent;renderCloud();document.querySelector(".word-cloud-card").scrollIntoView({behavior:"smooth",block:"center"});}));
  function showSimilar(keyword){
    const selected=scored.find(r=>r.keyword===keyword); if(!selected)return;
    const terms=scored.filter(r=>r.cluster===selected.cluster&&r.keyword!==keyword).slice(0,10);
    $("similarExplorer").innerHTML=`<div class="selected-keyword"><small>Keyword seleccionada</small><h3>${selected.keyword}</h3><div><span>${intentNames[selected.intent]}</span><span>${exact.format(selected.volume)} búsquedas/mes</span><span>Prioridad ${selected.score}/100</span><span>${selected.cluster}</span></div></div><div class="similar-list"><small>Búsquedas del mismo territorio</small>${terms.map(r=>`<button data-keyword="${r.keyword.replace(/"/g,'&quot;')}"><span>${r.keyword}</span><b>${exact.format(r.volume)}</b></button>`).join("")}</div>`;
    $("similarExplorer").querySelectorAll("button").forEach(button=>button.addEventListener("click",()=>showSimilar(button.dataset.keyword)));
  }

  const monthNames=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
  const byYear=year=>history.filter(d=>d.month.startsWith(String(year))).map(d=>({...d,monthIndex:Number(d.month.slice(5))-1}));
  const h2025=byYear(2025), h2026=byYear(2026);
  const peaks=[...history].sort((a,b)=>b.value-a.value);
  const monthLabel=iso=>`${monthNames[Number(iso.slice(5))-1]} ${iso.slice(0,4)}`;
  $("peakMonth").textContent=monthLabel(peaks[0].month); $("peakValue").textContent=`${fmt.format(peaks[0].value)} búsquedas`;
  $("secondPeakMonth").textContent=monthLabel(peaks[1].month); $("secondPeakValue").textContent=`${fmt.format(peaks[1].value)} búsquedas`;
  const comparable2025=h2025.filter(d=>d.monthIndex<11).reduce((s,d)=>s+d.value,0), comparable2026=h2026.reduce((s,d)=>s+d.value,0);
  const annualChange=(comparable2026/comparable2025-1)*100; $("annualChange").textContent=`${annualChange>0?"+":""}${annualChange.toFixed(1)}%`;
  function renderHistory(){
    const width=1000,height=300,pad={l:54,r:18,t:18,b:34}, max=Math.max(...history.map(d=>d.value))*1.08;
    const x=i=>pad.l+i*(width-pad.l-pad.r)/11, y=v=>height-pad.b-v/max*(height-pad.t-pad.b);
    const path=data=>data.map((d,i)=>`${i?"L":"M"}${x(d.monthIndex)},${y(d.value)}`).join(" ");
    const grid=[0,.25,.5,.75,1].map(f=>`<line class="axis-line" x1="${pad.l}" y1="${y(max*f)}" x2="${width-pad.r}" y2="${y(max*f)}"/><text class="axis-label" x="0" y="${y(max*f)+3}">${fmt.format(max*f)}</text>`).join("");
    const labels=monthNames.map((m,i)=>`<text class="axis-label" text-anchor="middle" x="${x(i)}" y="${height-8}">${m}</text>`).join("");
    const points=(data,year)=>data.map(d=>`<circle class="point-${year}" cx="${x(d.monthIndex)}" cy="${y(d.value)}" r="4"><title>${monthLabel(d.month)}: ${exact.format(d.value)}</title></circle>`).join("");
    $("historyChart").innerHTML=`<svg viewBox="0 0 ${width} ${height}" role="img">${grid}${labels}<path class="line-2025" d="${path(h2025)}"/>${points(h2025,2025)}<path class="line-2026" d="${path(h2026)}"/>${points(h2026,2026)}</svg>`;
  } renderHistory();

  const monthlySeasonality=monthNames.map((name,i)=>{const values=history.filter(d=>Number(d.month.slice(5))-1===i).map(d=>d.value);return {name,value:values.reduce((s,v)=>s+v,0)/values.length};});
  const seasonalTotal=monthlySeasonality.reduce((s,m)=>s+m.value,0), weights=monthlySeasonality.map(m=>m.value/seasonalTotal);
  function allocate(total, rawWeights){const rounded=rawWeights.map(w=>Math.round(total*w/10000)*10000);rounded[rounded.length-1]+=total-rounded.reduce((s,v)=>s+v,0);return rounded;}
  const google=allocate(cfg.investment2027.googleAds,weights);
  const metaWeights=weights.map(w=>(1-cfg.investment2027.metaSeasonalityWeight)/12+cfg.investment2027.metaSeasonalityWeight*w);
  const meta=allocate(cfg.investment2027.metaAds,metaWeights);
  const money=v=>new Intl.NumberFormat(cfg.locale,{style:"currency",currency:cfg.currency,maximumFractionDigits:0}).format(v);
  $("googleBudget").textContent=money(cfg.investment2027.googleAds); $("metaBudget").textContent=money(cfg.investment2027.metaAds); $("totalBudget").textContent=money(cfg.investment2027.googleAds+cfg.investment2027.metaAds);
  const focus=["Siempre activo · preparación San Valentín","San Valentín","Día de la Mujer","Previa Día de la Madre","Día de la Madre","Siempre activo y remarketing","Optimización de temporada baja","Previa Amor y Amistad","Amor y Amistad","Remarketing y ocasiones","Black Friday / fin de año","Navidad y cierre de año"];
  const focusWhy=["Construye audiencias y aprende antes del pico de febrero.","La intención de regalar flores se concentra alrededor del 14 de febrero.","Existe una ocasión comercial clara alrededor del 8 de marzo.","Permite captar búsquedas y preparar audiencias antes del Día de la Madre.","Es una de las fechas de mayor demanda; se prioriza intención de compra y remarketing.","Mantiene presencia y recupera personas que visitaron productos sin comprar.","Se reduce presión para aprender y proteger rentabilidad en meses más tranquilos.","Prepara audiencias y mensajes antes de Amor y Amistad.","Es el mayor pico proyectado del año para el mercado colombiano.","Aprovecha audiencias recientes y búsquedas de distintas ocasiones.","Captura intención promocional y prepara compras de fin de año.","Responde a regalos navideños y pedidos de cierre de año."];
  const maxBudget=Math.max(...google.map((g,i)=>g+meta[i]));
  $("budgetChart").innerHTML=monthNames.map((m,i)=>`<div class="budget-col"><b>${fmt.format(google[i]+meta[i])}</b><div class="budget-stack" style="height:${(google[i]+meta[i])/maxBudget*220}px"><i class="meta" style="height:${meta[i]/(google[i]+meta[i])*100}%"></i><i class="google" style="height:${google[i]/(google[i]+meta[i])*100}%"></i></div><small>${m}</small></div>`).join("");
  $("budgetTable").innerHTML=monthNames.map((m,i)=>`<tr><td>${m}</td><td>${(weights[i]*100).toFixed(1)}%</td><td>${money(google[i])}</td><td>${money(meta[i])}</td><td><b>${money(google[i]+meta[i])}</b></td><td><span class="focus-tip" tabindex="0">${focus[i]}<i>${focusWhy[i]}</i></span></td></tr>`).join("");
  $("googleTotalCell").textContent=money(google.reduce((s,v)=>s+v,0)); $("metaTotalCell").textContent=money(meta.reduce((s,v)=>s+v,0)); $("grandTotalCell").textContent=money(google.reduce((s,v)=>s+v,0)+meta.reduce((s,v)=>s+v,0));
  $("decemberBudget").textContent=money(Math.round((google[11]+meta[11])*10/31/10000)*10000);

  function renderTable(){
    const intent=$("intentFilter").value; const query=$("keywordSearch").value.trim().toLowerCase();
    const filtered=scored.filter(r=>(intent==="all"||r.intent===intent)&&(!query||r.keyword.toLowerCase().includes(query)));
    $("visibleCount").textContent=exact.format(filtered.length);
    $("keywordTable").innerHTML=filtered.slice(0,150).map(r=>`<tr><td>${r.keyword}</td><td><span class="tag">${intentNames[r.intent]}</span></td><td>${exact.format(r.volume)}</td><td class="${r.yoyNumber>0?'positive':r.yoyNumber<0?'negative':''}">${r.yoy||'—'}</td><td>${r.competition}</td><td><span class="score">${r.score}</span></td><td>${asset[r.intent]}</td></tr>`).join("");
  }
  $("intentFilter").addEventListener("change",renderTable); $("keywordSearch").addEventListener("input",renderTable); renderTable();
  $("printButton").addEventListener("click",()=>window.print());
  const nav=[...document.querySelectorAll(".nav-item")];
  const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting) nav.forEach(n=>n.classList.toggle("active",n.hash===`#${e.target.id}`));}),{rootMargin:"-35% 0px -60%"});
  document.querySelectorAll(".section").forEach(s=>observer.observe(s));
})();
