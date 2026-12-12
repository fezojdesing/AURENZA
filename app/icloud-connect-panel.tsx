"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CalendarCheck2, Link2, ShieldCheck, Unplug } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";

type Connection = { apple_id: string; calendar_name: string | null; sync_enabled: boolean };

export default function ICloudConnectPanel() {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [appleId, setAppleId] = useState("");
  const [appPassword, setAppPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadConnection() {
    const supabase = getSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from("icloud_calendar_connections")
      .select("apple_id,calendar_name,sync_enabled").eq("user_id", user.id).maybeSingle();
    setConnection(data);
    if (data?.apple_id) setAppleId(data.apple_id);
  }

  useEffect(() => { void loadConnection(); }, []);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Tu sesión expiró. Inicia sesión nuevamente.");
      const response = await fetch("/api/icloud/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ appleId, appPassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No pudimos validar la cuenta de iCloud.");
      setAppPassword("");
      setNotice(result.message || "Cuenta de iCloud conectada.");
      await loadConnection();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No pudimos conectar iCloud.");
    } finally { setBusy(false); }
  }

  async function disconnect() {
    if (!window.confirm("¿Desconectar iCloud de AURENZA? Tus eventos de iCloud no se eliminarán.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const supabase = getSupabaseClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Tu sesión expiró.");
      const { error: deleteError } = await supabase.from("icloud_calendar_connections").delete().eq("user_id", user.id);
      if (deleteError) throw deleteError;
      setConnection(null); setAppleId(""); setNotice("iCloud se desconectó. Los eventos de Apple permanecen intactos.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No pudimos desconectar iCloud.");
    } finally { setBusy(false); }
  }

  return <section className="panel icloud-connect-panel">
    <div className="panel-heading">
      <div><h2>Conexión con iCloud</h2><p>Prepara tu calendario de Apple para sincronizarlo con AURENZA.</p></div>
      <span className="focus-icon"><CalendarCheck2 size={17}/></span>
    </div>
    {connection ? <div className="icloud-connected">
      <span className="icloud-connected-icon"><ShieldCheck size={19}/></span>
      <div><strong>Cuenta validada</strong><small>{connection.apple_id} · {connection.calendar_name || "Calendario de iCloud"}</small><p>La conexión está guardada de forma cifrada. La sincronización automática sigue pausada hasta terminar las pruebas.</p></div>
      <button type="button" className="icloud-disconnect" onClick={disconnect} disabled={busy}><Unplug size={14}/> Desconectar</button>
    </div> : <form className="icloud-form" onSubmit={connect}>
      <label htmlFor="icloud-apple-id">Correo de tu cuenta de Apple</label>
      <input id="icloud-apple-id" type="email" autoComplete="username" value={appleId} onChange={e=>setAppleId(e.target.value)} placeholder="tu@icloud.com" required/>
      <label htmlFor="icloud-app-password">Contraseña específica para apps</label>
      <input id="icloud-app-password" type="password" autoComplete="off" value={appPassword} onChange={e=>setAppPassword(e.target.value)} placeholder="xxxx-xxxx-xxxx-xxxx" required/>
      <p className="icloud-help">Se genera desde account.apple.com, en Contraseñas específicas de apps. No uses la contraseña habitual de tu cuenta Apple.</p>
      <button className="primary-button" type="submit" disabled={busy}><Link2 size={15}/>{busy ? "Validando con Apple..." : "Validar y conectar iCloud"}</button>
    </form>}
    {notice && <p className="icloud-notice" role="status">{notice}</p>}
    {error && <p className="course-error" role="alert">{error}</p>}
  </section>;
}
