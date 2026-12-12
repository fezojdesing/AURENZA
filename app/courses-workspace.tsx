"use client";

import { useEffect, useState, type FormEvent, type CSSProperties } from "react";
import { GraduationCap, Plus, X, ArrowUpRight, BookOpen, Pencil, Check, RotateCcw } from "lucide-react";
import { getSupabaseClient } from "../lib/supabase";

type Course = { id: string; name: string; description: string | null; color: string | null; term: number | null };

export default function CoursesWorkspace() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#A65F43");
  const [term, setTerm] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editColor, setEditColor] = useState("#A65F43");
  const [updating, setUpdating] = useState(false);

  async function loadCourses() {
    setLoading(true); setError("");
    try {
      const supabase = getSupabaseClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Tu sesión ha expirado. Inicia sesión nuevamente.");
      const { data, error: queryError } = await supabase.from("courses")
        .select("id, name, description, color, term").eq("user_id", user.id).order("created_at", { ascending: false });
      if (queryError) throw queryError;
      setCourses(data ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No pudimos cargar tus materias.");
    } finally { setLoading(false); }
  }

  useEffect(() => { void loadCourses(); }, []);

  async function createCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true); setError("");
    try {
      const supabase = getSupabaseClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Inicia sesión para guardar una materia.");
      const { error: insertError } = await supabase.from("courses").insert({
        user_id: user.id, name: name.trim(), description: description.trim() || null, color, term: term ? Number(term) : null
      });
      if (insertError) throw insertError;
      setName(""); setDescription(""); setColor("#A65F43"); setTerm("");
      await loadCourses();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No pudimos guardar la materia.");
    } finally { setSaving(false); }
  }

  function beginEdit(course: Course) {
    setEditingId(course.id); setEditName(course.name); setEditDescription(course.description ?? ""); setEditColor(course.color || "#A65F43"); setError("");
  }

  async function saveCourseEdit(id: string) {
    if (!editName.trim()) { setError("Escribe el nombre de la materia."); return; }
    setUpdating(true); setError("");
    try {
      const { error: updateError } = await getSupabaseClient().from("courses").update({ name: editName.trim(), description: editDescription.trim() || null, color: editColor }).eq("id", id);
      if (updateError) throw updateError;
      setCourses(current => current.map(course => course.id === id ? { ...course, name: editName.trim(), description: editDescription.trim() || null, color: editColor } : course));
      setEditingId(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No pudimos actualizar la materia.");
    } finally { setUpdating(false); }
  }

  async function deleteCourse(id: string) {
    if (!window.confirm("¿Eliminar esta materia? Las actividades y calificaciones vinculadas se conservarán, pero quedarán sin materia asignada.")) return;
    try {
      const { error: deleteError } = await getSupabaseClient().from("courses").delete().eq("id", id);
      if (deleteError) throw deleteError;
      setCourses(current => current.filter(course => course.id !== id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No pudimos eliminar la materia.");
    }
  }

  const termNames = ["", "Primer", "Segundo", "Tercer", "Cuarto", "Quinto"];
  return <div className="courses-workspace editorial-courses">
    <div className="editorial-kicker"><span>CUADERNO DIGITAL / ORGANIZACIÓN ACADÉMICA</span><span>VOL. 02 — MATERIAS</span></div>
    <section className="module-hero courses-hero">
      <div><div className="eyebrow"><GraduationCap size={14}/> TU MAPA ACADÉMICO</div><h1>Mis materias<span className="orange-period">.</span></h1>
      <p className="intro">Cada curso, una nueva perspectiva. Mantén tus ideas y entregas en orden.</p></div>
      <div className="module-hero-index"><span>02</span><small>APRENDER<br/>EN PROCESO</small></div>
    </section>
    <div className="courses-layout editorial-courses-layout">
      <section className="panel course-form-panel editorial-form-panel">
        <div className="panel-heading"><div><div className="editorial-label">01 — NUEVO REGISTRO</div><h2>Una nueva materia.</h2><p>Agrega un curso a tu espacio personal.</p></div><span className="focus-icon"><Plus size={18}/></span></div>
        <form className="course-form" onSubmit={createCourse}>
          <label htmlFor="course-name">Nombre de la materia</label>
          <input id="course-name" value={name} onChange={event => setName(event.target.value)} placeholder="Ej. Administración financiera" required maxLength={100}/>
          <label htmlFor="course-term">Cuatrimestre</label>
          <select id="course-term" value={term} onChange={event => setTerm(event.target.value)}><option value="">Por asignar</option>{[1,2,3,4,5].map(value => <option key={value} value={value}>{termNames[value]} cuatrimestre</option>)}</select>
          <label htmlFor="course-description">Descripción <span>(opcional)</span></label>
          <textarea id="course-description" value={description} onChange={event => setDescription(event.target.value)} placeholder="¿Qué abordarás en esta materia?" rows={3}/>
          <label htmlFor="course-color">Color identificador</label>
          <div className="color-control"><input id="course-color" type="color" value={color} onChange={event => setColor(event.target.value)}/><span>{color.toUpperCase()}</span></div>
          <button className="primary-button glass-button" type="submit" disabled={saving || !name.trim()}><Plus size={17}/>{saving ? "Guardando..." : "Guardar materia"}<ArrowUpRight size={15}/></button>
        </form>
      </section>
      <section className="panel course-list-panel editorial-course-list">
        <div className="panel-heading"><div><div className="editorial-label">02 — TU COLECCIÓN</div><h2>Espacio académico.</h2><p>{courses.length} {courses.length === 1 ? "materia registrada" : "materias registradas"}</p></div><span className="course-count">{courses.length.toString().padStart(2,"0")}</span></div>
        {loading ? <div className="course-empty">Cargando tus materias...</div> : courses.length === 0 ? <div className="course-empty"><span className="empty-icon"><GraduationCap size={23}/></span><strong>Aún no tienes materias</strong><span>Agrega tu primera materia para comenzar a organizar tus actividades.</span></div> : <div className="editorial-course-grid">{courses.map((course,index) => <article className="editorial-course-card" key={course.id} style={{"--course-accent":course.color || "#A65F43"} as CSSProperties}>
          <div className="editorial-course-card-top"><span className="course-edition">MATERIA / {String(index+1).padStart(2,"0")}</span><div className="course-card-actions">{editingId !== course.id && <button className="delete-course edit-course" type="button" onClick={() => beginEdit(course)} aria-label={`Editar ${course.name}`} title="Editar materia"><Pencil size={14}/></button>}<button className="delete-course" type="button" onClick={() => void deleteCourse(course.id)} aria-label={`Eliminar ${course.name}`} title="Eliminar materia"><X size={16}/></button></div></div>
          <span className="editorial-course-symbol"><BookOpen size={20}/></span>
          {editingId === course.id ? <div className="course-edit-form"><input aria-label="Nombre de la materia" value={editName} onChange={event=>setEditName(event.target.value)} maxLength={100}/><textarea aria-label="Descripción de la materia" value={editDescription} onChange={event=>setEditDescription(event.target.value)} rows={2} placeholder="Descripción breve"/><div className="course-edit-color"><input aria-label="Color identificador" type="color" value={editColor} onChange={event=>setEditColor(event.target.value)}/><span>Color identificador</span></div><div className="course-edit-actions"><button type="button" onClick={()=>void saveCourseEdit(course.id)} disabled={updating || !editName.trim()}><Check size={14}/>{updating ? "Guardando..." : "Guardar"}</button><button type="button" className="course-edit-cancel" onClick={()=>setEditingId(null)} disabled={updating}><RotateCcw size={13}/>Cancelar</button></div></div> : <><h3>{course.name}</h3><p>{course.description || "Una nueva etapa de aprendizaje."}</p></>}
          <div className="editorial-course-card-footer"><label htmlFor={`term-${course.id}`}>CUATRIMESTRE</label><select id={`term-${course.id}`} aria-label={"Cuatrimestre de "+course.name} value={course.term ?? ""} onChange={async event => { const value=event.target.value; const {error:updateError}=await getSupabaseClient().from("courses").update({term:value?Number(value):null}).eq("id",course.id); if(updateError){setError(updateError.message);return;} setCourses(current=>current.map(item=>item.id===course.id?{...item,term:value?Number(value):null}:item)); }}><option value="">Por asignar</option>{[1,2,3,4,5].map(value=><option key={value} value={value}>{termNames[value]}</option>)}</select></div>
        </article>)}</div>}
      </section>
    </div>
    {error && <p className="course-error" role="alert">{error}</p>}
    <footer>AURENZA <span>·</span> ORGANIZA · PLANEA · LOGRA <span className="footer-right">Tu espacio, siempre contigo.</span></footer>
  </div>;
}
