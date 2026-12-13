import React, { useEffect, useMemo, useState } from "react";
import { supabase, isConfigured } from "./supabase";
import { Crown, LockKeyhole, LogOut, Plus, Minus, History, Trophy, WandSparkles, RefreshCw } from "lucide-react";

const DEFAULT_HOUSES = [
  { id: "grifondoro", name: "Grifondoro", emblem: "🦁", color: "#b83a38", points: 0 },
  { id: "serpeverde", name: "Serpeverde", emblem: "🐍", color: "#28734d", points: 0 },
  { id: "corvonero", name: "Corvonero", emblem: "🦅", color: "#345d9c", points: 0 },
  { id: "tassorosso", name: "Tassorosso", emblem: "🦡", color: "#c49a32", points: 0 }
];

export default function App() {
  const [houses, setHouses] = useState(DEFAULT_HOUSES);
  const [events, setEvents] = useState([]);
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selected, setSelected] = useState("grifondoro");
  const [points, setPoints] = useState("10");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(isConfigured);
  const [tab, setTab] = useState("classifica");

  const sorted = useMemo(() => [...houses].sort((a,b) => b.points - a.points), [houses]);
  const top = sorted[0];
  const tied = sorted.filter(h => h.points === top?.points).length > 1;
  const max = Math.max(1, ...houses.map(h => h.points));

  async function loadData() {
    if (!isConfigured) return;
    setLoading(true);
    const [{ data: houseRows, error: hErr }, { data: eventRows, error: eErr }] = await Promise.all([
      supabase.from("houses").select("*").order("name"),
      supabase.from("score_events").select("*").order("created_at", { ascending: false }).limit(50)
    ]);
    if (hErr || eErr) setMessage(hErr?.message || eErr?.message || "Errore nel caricamento.");
    if (houseRows?.length) setHouses(houseRows.map(h => ({...h, points: Number(h.points)})));
    if (eventRows) setEvents(eventRows);
    setLoading(false);
  }

  useEffect(() => {
    if (!isConfigured) return;
    loadData();
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: auth } = supabase.auth.onAuthStateChange((_event, current) => setSession(current));
    const channel = supabase.channel("public-score-updates")
      .on("postgres_changes", { event: "*", schema: "public", table: "houses" }, loadData)
      .on("postgres_changes", { event: "*", schema: "public", table: "score_events" }, loadData)
      .subscribe();
    return () => { auth.subscription.unsubscribe(); supabase.removeChannel(channel); };
  }, []);

  async function signIn(e) {
    e.preventDefault(); setBusy(true); setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    setMessage(error ? error.message : "Accesso effettuato.");
  }

  async function signOut() {
    await supabase.auth.signOut();
    setMessage("Sei uscito dal pannello organizzatore.");
  }

  async function addScore(direction) {
    const n = Number(points);
    if (!Number.isSafeInteger(n) || n <= 0) return setMessage("Inserisci un numero intero di punti maggiore di zero.");
    const house = houses.find(h => h.id === selected);
    if (!house) return;
    if (direction < 0 && house.points < n) return setMessage("Non puoi portare il punteggio sotto zero.");
    setBusy(true); setMessage("");
    const { error } = await supabase.rpc("record_score", {
      p_house_id: selected,
      p_delta: direction * n,
      p_reason: reason.trim() || (direction > 0 ? "Punti assegnati" : "Punti sottratti")
    });
    setBusy(false);
    if (error) setMessage(error.message);
    else { setReason(""); setMessage("Punteggio aggiornato!"); await loadData(); }
  }

  async function resetCompetition() {
    if (!window.confirm("Vuoi davvero azzerare tutti i punteggi e la cronologia? Questa azione non può essere annullata.")) return;
    setBusy(true);
    const { error } = await supabase.rpc("reset_competition");
    setBusy(false);
    setMessage(error ? error.message : "Competizione azzerata.");
    await loadData();
  }

  if (!isConfigured) return <SetupScreen />;

  return <main className="app-shell">
    <header className="hero">
      <div className="topline"><span>✦ IL TORNEO DELLE CASE ✦</span><span className="live"><i/> AGGIORNAMENTO LIVE</span></div>
      <div className="hero-art"><div className="stars">✧　·　✦　　✧　·　✦　　✧</div><div className="castle">♜</div><div className="hero-copy"><p>IL DESTINO È NELLE VOSTRE MANI</p><h1>La Coppa<br/>delle Case</h1><div className="ornament">━━━━━━ ✦ ━━━━━━</div><span>HOGWARTS · CLASSIFICA UFFICIALE</span></div></div>
      <nav className="tabs">
        <button className={tab==="classifica"?"active":""} onClick={()=>setTab("classifica")}><Trophy size={16}/> Classifica</button>
        <button className={tab==="registro"?"active":""} onClick={()=>setTab("registro")}><History size={16}/> Registro</button>
        <button className={tab==="organizzatore"?"active":""} onClick={()=>setTab("organizzatore")}><LockKeyhole size={16}/> Organizzatore</button>
      </nav>
    </header>

    <section className="content">
      {message && <div className="notice" role="status">{message}<button onClick={()=>setMessage("")}>×</button></div>}
      {loading && <p className="muted center">Aggiornamento della classifica…</p>}

      {tab==="classifica" && <>
        <div className="section-heading"><span>✦</span><div><small>IL PUNTEGGIO ATTUALE</small><h2>Classifica generale</h2></div><span>✦</span></div>
        <div className="leader-card"><div className="crown"><Crown size={24}/></div><small>{tied ? "PRIMO POSTO IN PARITÀ" : "CASA IN TESTA"}</small><h3>{tied ? "La sfida è aperta" : `${top?.emblem || "🏆"} ${top?.name || "—"}`}</h3><p>{tied ? "Più case condividono il primo posto." : `${top?.points ?? 0} punti conquistati`}</p></div>
        <div className="score-list">{sorted.map((h,i)=><article className={`house-card ${i===0&&!tied?"first":""}`} key={h.id}>
          <div className="house-top"><span className="rank">{String(i+1).padStart(2,"0")}</span><span className="emblem">{h.emblem}</span><div className="house-name"><h3>{h.name}</h3><small>{i===0&&!tied?"IN VETTA":i===1?"ALL'INSEGUIMENTO":"IN GARA"}</small></div><strong className="points">{h.points}<small> pt</small></strong></div>
          <div className="bar"><span style={{width:`${Math.max(h.points===0?0:3,(h.points/max)*100)}%`,background:h.color}}/></div>
        </article>)}</div>
        <p className="footnote"><WandSparkles size={14}/> I punteggi si aggiornano automaticamente quando l'organizzatore registra una modifica.</p>
      </>}

      {tab==="registro" && <>
        <div className="section-heading"><span>✦</span><div><small>LA MEMORIA DEL TORNEO</small><h2>Registro dei punti</h2></div><span>✦</span></div>
        {events.length===0 ? <div className="empty">Ancora nessun punto assegnato.<br/>La storia della Coppa deve ancora cominciare.</div> : <div className="event-list">{events.map(ev=><article className="event" key={ev.id}><div className="event-icon">{DEFAULT_HOUSES.find(h=>h.id===ev.house_id)?.emblem || "✨"}</div><div className="event-info"><b>{ev.house_name || DEFAULT_HOUSES.find(h=>h.id===ev.house_id)?.name}</b><span>{ev.reason || "Punteggio aggiornato"}</span><small>{new Date(ev.created_at).toLocaleString("it-IT")}</small></div><strong className={ev.delta>0?"positive":"negative"}>{ev.delta>0?"+":""}{ev.delta}</strong></article>)}</div>}
      </>}

      {tab==="organizzatore" && <>
        <div className="section-heading"><span>✦</span><div><small>AREA RISERVATA</small><h2>Gestione punteggi</h2></div><span>✦</span></div>
        {!session ? <form className="admin-panel" onSubmit={signIn}><div className="lock-emblem"><LockKeyhole size={26}/></div><h3>Accesso organizzatore</h3><p>Accedi con l'account autorizzato per modificare i punteggi.</p><label>Email<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="primary" disabled={busy}>{busy?"Accesso…":"Entra nel pannello"}</button></form> :
          <div className="admin-panel"><div className="admin-head"><div><small>SESSIONE ORGANIZZATORE</small><h3>Assegna punti</h3></div><button className="icon-button" onClick={signOut} title="Esci"><LogOut size={18}/></button></div>
            <label>Casa<select value={selected} onChange={e=>setSelected(e.target.value)}>{houses.map(h=><option value={h.id} key={h.id}>{h.emblem} {h.name}</option>)}</select></label>
            <label>Punti<input type="number" min="1" step="1" value={points} onChange={e=>setPoints(e.target.value)}/></label>
            <label>Motivazione<input value={reason} onChange={e=>setReason(e.target.value)} placeholder="Es. Vittoria nella prova di pozioni"/></label>
            <div className="action-row"><button className="primary" disabled={busy} onClick={()=>addScore(1)}><Plus size={17}/> Aggiungi</button><button className="secondary" disabled={busy} onClick={()=>addScore(-1)}><Minus size={17}/> Sottrai</button></div>
            <div className="danger-zone"><p>Operazione irreversibile</p><button className="danger" disabled={busy} onClick={resetCompetition}>Azzera punteggi e registro</button></div>
          </div>}
      </>}
    </section>
    <footer><div>✦</div><p>DRACO DORMIENS NUNQUAM TITILLANDUS</p><small>Una competizione, quattro casate, una sola Coppa.</small></footer>
  </main>;
}

function SetupScreen() {
  return <main className="setup-wrap"><div className="setup-card"><div className="setup-mark">✦</div><p className="eyebrow">LA COPPA DELLE CASE</p><h1>La magia sta per cominciare.</h1><p>Il progetto è pronto, ma deve ancora essere collegato al tuo database Supabase.</p><ol><li>Crea un progetto Supabase.</li><li>Esegui lo script <code>supabase/schema.sql</code> nell'SQL Editor.</li><li>Copia URL e chiave pubblicabile nel file <code>.env</code>.</li><li>Avvia o pubblica il progetto seguendo il README.</li></ol><p className="setup-note">Non inserire mai una chiave <strong>service_role</strong> nel frontend. Usa soltanto la chiave pubblicabile/anon.</p></div></main>;
}
