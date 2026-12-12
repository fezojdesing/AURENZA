import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createDAVClient } from "tsdav";
import { encryptICloudPassword } from "@/lib/icloud-crypto";

export const runtime = "nodejs";

function getBearer(request: Request) {
  const value = request.headers.get("authorization") || "";
  return value.startsWith("Bearer ") ? value.slice(7) : "";
}

async function getUser(request: Request) {
  const token = getBearer(request);
  if (!token) throw new Error("Inicia sesión para conectar iCloud.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("La conexión de Supabase no está configurada.");
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new Error("Tu sesión no es válida. Vuelve a iniciar sesión.");
  return { user: data.user, supabase };
}

export async function POST(request: Request) {
  try {
    const { user, supabase } = await getUser(request);
    const body = await request.json();
    const appleId = typeof body.appleId === "string" ? body.appleId.trim() : "";
    const appPassword = typeof body.appPassword === "string" ? body.appPassword.replace(/\s/g, "") : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(appleId)) {
      return NextResponse.json({ error: "Escribe el correo de tu cuenta de Apple." }, { status: 400 });
    }
    if (!/^[a-zA-Z0-9-]{12,32}$/.test(appPassword)) {
      return NextResponse.json({ error: "La contraseña específica de Apple no tiene el formato esperado." }, { status: 400 });
    }

    const client = await createDAVClient({
      serverUrl: "https://caldav.icloud.com",
      credentials: { username: appleId, password: appPassword },
      authMethod: "Basic",
      defaultAccountType: "caldav",
    });
    const calendars = await client.fetchCalendars();
    if (!calendars.length) throw new Error("Apple validó el acceso, pero no encontramos calendarios disponibles.");

    const primary = calendars.find((calendar: any) => calendar.displayName?.toLowerCase() === "home") || calendars[0];
    const encrypted = encryptICloudPassword(appPassword);
    const { error: saveError } = await supabase.from("icloud_calendar_connections").upsert({
      user_id: user.id,
      apple_id: appleId,
      encrypted_app_password: encrypted,
      calendar_url: primary.url,
      calendar_name: primary.displayName || "Calendario de iCloud",
      sync_enabled: false,
      last_sync_error: null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (saveError) throw saveError;

    return NextResponse.json({
      connected: true,
      calendarName: primary.displayName || "Calendario de iCloud",
      calendarsAvailable: calendars.length,
      syncEnabled: false,
      message: "La cuenta se validó y quedó conectada. La sincronización aún está pausada hasta completar la prueba de eventos.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No pudimos conectar con iCloud.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
