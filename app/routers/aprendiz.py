"""M?dulo de rutas REST: Aprendiz, Progreso, Cat?logo y Evaluaciones."""
import base64
from fastapi import APIRouter, HTTPException, BackgroundTasks, UploadFile, File, Form, Query, Request
from fastapi.responses import FileResponse, StreamingResponse, Response, JSONResponse
from app.core import *

router = APIRouter(tags=["Aprendiz, Progreso, Cat?logo y Evaluaciones"])


@router.get("/api/material/{curso_id}/test")
def obtener_test_coleccion(curso_id: int):
    """Retorna las preguntas y opciones del test interactivo para una colección dada"""
    return {"status": "success", "data": obtener_test_para_curso(curso_id)}


@router.get("/api/material/catalogo")
def obtener_catalogo_completo(organizacion_id: Optional[int] = None, incluir_ocultos: Optional[bool] = False):
    if organizacion_id:
        query = """
            SELECT m.id,
                   COALESCE(MAX(a.titulo_snapshot), m.titulo) as titulo,
                   COALESCE(MAX(a.tipo_material_snapshot), m.tipo_material) as tipo_material,
                   COALESCE(MAX(a.enlace_url_snapshot), m.enlace_url) as enlace_url,
                   m.rol_destino, m.fecha_publicacion,
                   COALESCE(MAX(a.total_modulos_snapshot), m.total_modulos, 3) as total_modulos,
                   m.descripcion_modulos,
                   COALESCE(m.oculto_catalogo_global, 0) as oculto_catalogo_global,
                   COUNT(DISTINCT CASE WHEN a.organizacion_id IS NOT NULL THEN a.organizacion_id END) as total_instituciones_enviadas,
                   MAX(a.fecha_asignacion) as ultima_fecha_envio,
                   MAX(COALESCE(a.etiqueta_destino, 'Para Todos')) as etiqueta_destino,
                   MAX(a.mensaje_superadmin) as mensaje_superadmin,
                   MAX(o.nombre) as organizacion_nombre
            FROM material_capacitacion m
            JOIN asignacion_material a ON m.id = a.material_id
            LEFT JOIN organizaciones o ON a.organizacion_id = o.id
            WHERE (a.organizacion_id = ? OR a.organizacion_id IS NULL)
            GROUP BY m.id, m.titulo, m.tipo_material, m.enlace_url, m.rol_destino, m.fecha_publicacion, m.total_modulos, m.descripcion_modulos, m.oculto_catalogo_global
            ORDER BY MAX(a.id) DESC
        """
        materiales = db.execute_query(query, (organizacion_id,), fetchall=True)
        return {"status": "success", "data": materiales or []}

    query = """
        SELECT m.id, m.titulo, m.tipo_material, m.enlace_url, m.rol_destino, m.fecha_publicacion,
               COALESCE(m.total_modulos, 3) as total_modulos,
               m.descripcion_modulos,
               COALESCE(m.oculto_catalogo_global, 0) as oculto_catalogo_global,
               COUNT(DISTINCT CASE WHEN a.organizacion_id IS NOT NULL THEN a.organizacion_id END) as total_instituciones_enviadas,
               MAX(a.fecha_asignacion) as ultima_fecha_envio,
               MAX(COALESCE(a.etiqueta_destino, 'Para Todos')) as etiqueta_destino,
               MAX(a.mensaje_superadmin) as mensaje_superadmin,
               CASE WHEN COUNT(a.id) = 0 THEN 'En Catálogo (Sin asignar aún)'
                    WHEN SUM(CASE WHEN a.organizacion_id IS NULL THEN 1 ELSE 0 END) > 0 THEN 'Acceso Global (Todas)'
                    ELSE MAX(o.nombre) END as organizacion_nombre
        FROM material_capacitacion m
        LEFT JOIN asignacion_material a ON m.id = a.material_id
        LEFT JOIN organizaciones o ON a.organizacion_id = o.id
        WHERE 1=1
    """
    params = []
    if not incluir_ocultos:
        query += " AND COALESCE(m.oculto_catalogo_global, 0) = 0"
        
    query += " GROUP BY m.id, m.titulo, m.tipo_material, m.enlace_url, m.rol_destino, m.fecha_publicacion, m.total_modulos, m.descripcion_modulos, m.oculto_catalogo_global ORDER BY m.id DESC"
    materiales = db.execute_query(query, tuple(params), fetchall=True)
    return {"status": "success", "data": materiales or []}


@router.get("/api/aprendiz/progreso/{usuario_id}")
def obtener_progreso_aprendiz(usuario_id: int):
    """Permite al estudiante ver sus cursos asignados con su porcentaje de progreso real, mentor asignado, institución y racha"""
    u = db.execute_query("""
        SELECT u.id, u.nombre, u.correo, u.rol, u.organizacion_id, u.mentor_id, u.foto_perfil,
               COALESCE(u.racha_semanas, 0) as racha_semanas,
               COALESCE(u.minutos_dedicados_totales, 0) as minutos_dedicados_totales,
               COALESCE(u.tema_decorativo, 'estandar') as tema_decorativo,
               u.fondo_personalizado, u.colores_personalizados, u.disenos_personalizados_json,
               o.nombre as organizacion_nombre,
               m.nombre as mentor_nombre, m.correo as mentor_correo, m.foto_perfil as mentor_foto_perfil
        FROM usuarios u
        LEFT JOIN organizaciones o ON o.id = u.organizacion_id
        LEFT JOIN usuarios m ON m.id = u.mentor_id
        WHERE u.id = ?
    """, (usuario_id,), fetchone=True)
    if u:
        row_rat_apr = db.execute_query(
            "SELECT COALESCE(SUM(duracion_minutos), 0) as mins FROM registro_actividad_tiempo WHERE usuario_id = ?",
            (usuario_id,),
            fetchone=True,
        )
        mins_reales_apr = int(round(max(
            float((row_rat_apr or {}).get("mins") or 0),
            float(u.get("minutos_dedicados_totales") or 0)
        )))
        u["minutos_dedicados_totales"] = mins_reales_apr
    org_id = u["organizacion_id"] if u and u.get("organizacion_id") else 1

    query = """
        SELECT m.id,
               COALESCE(MAX(a.titulo_snapshot), m.titulo) as titulo,
               COALESCE(MAX(a.tipo_material_snapshot), m.tipo_material) as tipo_material,
               COALESCE(MAX(a.enlace_url_snapshot), m.enlace_url) as enlace_url,
               COALESCE(MAX(a.total_modulos_snapshot), m.total_modulos, 3) as total_modulos,
               COALESCE(p.modulos_completados, 0) as modulos_completados,
               COALESCE(p.porcentaje_avance, 0) as porcentaje_avance,
               COALESCE(p.tiempo_dedicado_minutos, 0) as tiempo_dedicado_minutos,
               COALESCE(p.estado, 'No Iniciado') as estado
        FROM material_capacitacion m
        LEFT JOIN asignacion_material a ON m.id = a.material_id AND (a.organizacion_id = ? OR a.organizacion_id IS NULL)
        LEFT JOIN progreso_cursos p ON p.curso_id = m.id AND p.usuario_id = ?
        WHERE a.id IS NOT NULL
          AND (m.rol_destino != 'Mentor' OR m.rol_destino IS NULL)
        GROUP BY m.id, m.titulo, m.tipo_material, m.enlace_url, m.total_modulos, p.modulos_completados, p.porcentaje_avance, p.tiempo_dedicado_minutos, p.estado
        ORDER BY m.id DESC
    """
    cursos = db.execute_query(query, (org_id, usuario_id), fetchall=True) or []
    certs_rows = db.execute_query(
        """SELECT id, coleccion_id, modulo_numero, archivo_pdf_nombre,
                  COALESCE(estado_validacion, 'Subido') as estado_validacion,
                  fecha_subida, validado_por_nombre, fecha_validacion
           FROM certificados_modulos
           WHERE usuario_id = ?
           ORDER BY modulo_numero ASC, id DESC""",
        (usuario_id,),
        fetchall=True,
    ) or []
    certs_por_col = {}
    for cr in certs_rows:
        cid = cr["coleccion_id"]
        mnum = int(cr["modulo_numero"] or 0)
        if cid not in certs_por_col:
            certs_por_col[cid] = {}
        if mnum not in certs_por_col[cid]:
            certs_por_col[cid][mnum] = cr

    for c in cursos:
        tot = max(1, c.get("total_modulos") or 3)
        mapa_c = certs_por_col.get(c["id"], {})
        c["certificados_modulos"] = [mapa_c[k] for k in sorted(mapa_c.keys())]
        m_comp = c.get("modulos_completados") or 0
        pct = float(c.get("porcentaje_avance") or 0.0)
        if mapa_c:
            comp_certs = sum(1 for item in mapa_c.values() if item.get("estado_validacion") in ("Subido", "Validado"))
            if comp_certs > m_comp:
                m_comp = min(tot, comp_certs)
                pct = round((m_comp / tot) * 100.0, 1)
        if m_comp > 0 and pct == 0.0:
            pct = round((m_comp / tot) * 100.0, 1)
        elif pct > 0.0 and m_comp == 0:
            m_comp = max(1, round((pct / 100.0) * tot))
        c["porcentaje_avance"] = pct
        c["modulos_completados"] = m_comp

    # Quizzes del mentor asignado (o de la organización si no tiene mentor específico)
    mentor_id = u.get("mentor_id") if u else None
    if mentor_id:
        quizzes = db.execute_query("""
            SELECT q.id, q.mentor_id, q.titulo, q.tipo, q.descripcion, q.duracion_minutos, q.preguntas_json, q.fecha_creacion,
                   COALESCE(q.max_intentos, 1) as max_intentos,
                   q.retroalimentacion_general,
                   m.nombre as mentor_nombre,
                   pq.calificacion, pq.aprobado, pq.fecha_completado, pq.respuestas_json, pq.retroalimentacion_json,
                   COALESCE(pq.intentos_usados, CASE WHEN pq.id IS NOT NULL THEN 1 ELSE 0 END) as intentos_usados
            FROM quizzes_evaluaciones q
            JOIN usuarios m ON m.id = q.mentor_id
            LEFT JOIN progreso_quizzes pq ON pq.quiz_id = q.id AND pq.aprendiz_id = ?
            WHERE q.mentor_id = ? AND q.activo = 1 AND COALESCE(q.destinatario_rol, 'Aprendiz') = 'Aprendiz'
            ORDER BY q.id DESC
        """, (usuario_id, mentor_id), fetchall=True) or []
    else:
        quizzes = db.execute_query("""
            SELECT q.id, q.mentor_id, q.titulo, q.tipo, q.descripcion, q.duracion_minutos, q.preguntas_json, q.fecha_creacion,
                   COALESCE(q.max_intentos, 1) as max_intentos,
                   q.retroalimentacion_general,
                   m.nombre as mentor_nombre,
                   pq.calificacion, pq.aprobado, pq.fecha_completado, pq.respuestas_json, pq.retroalimentacion_json,
                   COALESCE(pq.intentos_usados, CASE WHEN pq.id IS NOT NULL THEN 1 ELSE 0 END) as intentos_usados
            FROM quizzes_evaluaciones q
            JOIN usuarios m ON m.id = q.mentor_id
            LEFT JOIN progreso_quizzes pq ON pq.quiz_id = q.id AND pq.aprendiz_id = ?
            WHERE q.organizacion_id = ? AND q.activo = 1 AND COALESCE(q.destinatario_rol, 'Aprendiz') = 'Aprendiz'
            ORDER BY q.id DESC
        """, (usuario_id, org_id), fetchall=True) or []

    intentos_map = {}
    try:
        rows_rq = db.execute_query(
            "SELECT quiz_id, COUNT(*) as cnt FROM respuestas_quizzes WHERE usuario_id = ? GROUP BY quiz_id",
            (usuario_id,),
            fetchall=True,
        ) or []
        for rrq in rows_rq:
            intentos_map[rrq["quiz_id"]] = int(rrq["cnt"] or 0)
    except Exception:
        pass

    for q in quizzes:
        try:
            q["preguntas"] = json.loads(q.get("preguntas_json") or "[]")
            q["total_preguntas"] = len(q["preguntas"])
        except Exception:
            q["preguntas"] = []
            q["total_preguntas"] = 0
        try:
            q["respuestas_aprendiz"] = json.loads(q.get("respuestas_json") or "{}") if q.get("respuestas_json") else None
        except Exception:
            q["respuestas_aprendiz"] = None
        try:
            q["retroalimentacion_mentor"] = json.loads(q.get("retroalimentacion_json") or "{}") if q.get("retroalimentacion_json") else {}
        except Exception:
            q["retroalimentacion_mentor"] = {}
        max_int = max(1, int(q.get("max_intentos") or 1))
        int_usados = max(int(q.get("intentos_usados") or 0), intentos_map.get(q["id"], 0))
        q["max_intentos"] = max_int
        q["intentos_usados"] = int_usados
        q["intentos_restantes"] = max(0, max_int - int_usados)
        q["bloqueado_intentos"] = int_usados >= max_int
        q["retroalimentacion_general"] = (q.get("retroalimentacion_general") or "").strip()

    # Compañeros del MISMO grupo (mismo mentor_id y misma organizacion_id) — SIN NOTAS DE QUIZZES (Privacidad estricta)
    companeros_ranking = []
    if mentor_id:
        pares = db.execute_query("""
            SELECT u2.id, u2.nombre, u2.correo, u2.foto_perfil,
                   COALESCE((
                       SELECT ROUND(AVG(p2.porcentaje_avance), 1)
                       FROM progreso_cursos p2
                       WHERE p2.usuario_id = u2.id
                   ), 0.0) as porcentaje_avance
            FROM usuarios u2
            WHERE u2.organizacion_id = ? AND u2.mentor_id = ? AND u2.rol = 'Aprendiz'
            ORDER BY porcentaje_avance DESC, u2.nombre ASC
        """, (org_id, mentor_id), fetchall=True) or []
        for idx_p, p_row in enumerate(pares, start=1):
            companeros_ranking.append({
                "posicion": idx_p,
                "id": p_row["id"],
                "nombre": p_row["nombre"],
                "correo": p_row["correo"],
                "foto_perfil": p_row.get("foto_perfil") or "",
                "porcentaje_avance": float(p_row.get("porcentaje_avance") or 0.0),
                "es_yo": int(p_row["id"]) == int(usuario_id)
            })

    return {
        "status": "success",
        "data": cursos,
        "usuario": u,
        "estudiante": u,
        "cursos": cursos,
        "quizzes": quizzes,
        "companeros_ranking": companeros_ranking
    }


@router.get("/api/quizzes/listar")
def listar_quizzes(
    mentor_id: Optional[int] = None,
    aprendiz_id: Optional[int] = None,
    organizacion_id: Optional[int] = None,
    destinatario_rol: Optional[str] = None,
    usuario_id: Optional[int] = None,
):
    """Retorna los quizzes y evaluaciones disponibles (para Aprendices o para Mentores)."""
    params = []
    where_clauses = ["q.activo = 1"]
    if mentor_id:
        where_clauses.append("q.mentor_id = ?")
        params.append(mentor_id)
    if organizacion_id:
        where_clauses.append("(q.organizacion_id = ? OR q.organizacion_id IS NULL)")
        params.append(organizacion_id)
    if destinatario_rol:
        where_clauses.append("COALESCE(q.destinatario_rol, 'Aprendiz') = ?")
        params.append(destinatario_rol.strip())

    sql = f"""
        SELECT q.id, q.mentor_id, q.organizacion_id, q.titulo, q.tipo, q.descripcion, q.duracion_minutos,
               q.preguntas_json, q.fecha_creacion,
               COALESCE(q.max_intentos, 1) as max_intentos,
               q.retroalimentacion_general,
               COALESCE(q.destinatario_rol, 'Aprendiz') as destinatario_rol,
               q.coleccion_titulo,
               m.nombre as mentor_nombre, m.correo as mentor_correo,
               COUNT(pq.id) as total_entregas,
               ROUND(AVG(COALESCE(pq.calificacion, 0)), 1) as promedio_calificacion
        FROM quizzes_evaluaciones q
        JOIN usuarios m ON m.id = q.mentor_id
        LEFT JOIN progreso_quizzes pq ON pq.quiz_id = q.id
        WHERE {" AND ".join(where_clauses)}
        GROUP BY q.id, q.mentor_id, q.organizacion_id, q.titulo, q.tipo, q.descripcion, q.duracion_minutos,
                 q.preguntas_json, q.fecha_creacion, q.max_intentos, q.retroalimentacion_general,
                 q.destinatario_rol, q.coleccion_titulo, m.nombre, m.correo
        ORDER BY q.id DESC
    """
    rows = db.execute_query(sql, tuple(params), fetchall=True) or []

    progreso_usuario = {}
    intentos_usuario = {}
    uid_consulta = usuario_id or aprendiz_id
    if uid_consulta:
        p_rows = db.execute_query(
            """SELECT quiz_id, calificacion, aprobado, tiempo_segundos, fecha_completado,
                      respuestas_json, retroalimentacion_json,
                      COALESCE(intentos_usados, 1) as intentos_usados
               FROM progreso_quizzes WHERE aprendiz_id = ?""",
            (uid_consulta,),
            fetchall=True
        ) or []
        for pr in p_rows:
            progreso_usuario[pr["quiz_id"]] = pr
        try:
            rq_rows = db.execute_query(
                "SELECT quiz_id, COUNT(*) as cnt FROM respuestas_quizzes WHERE usuario_id = ? GROUP BY quiz_id",
                (uid_consulta,),
                fetchall=True,
            ) or []
            for rqr in rq_rows:
                intentos_usuario[rqr["quiz_id"]] = int(rqr["cnt"] or 0)
        except Exception:
            pass

    for r in rows:
        try:
            pregs = json.loads(r.get("preguntas_json") or "[]")
            r["total_preguntas"] = len(pregs)
            r["preguntas_count"] = len(pregs)
            r["preguntas"] = pregs
        except Exception:
            r["total_preguntas"] = 0
            r["preguntas_count"] = 0
            r["preguntas"] = []
        r["total_respuestas"] = r.get("total_entregas") or 0
        max_int = max(1, int(r.get("max_intentos") or 1))
        r["max_intentos"] = max_int
        r["retroalimentacion_general"] = (r.get("retroalimentacion_general") or "").strip()
        pr = progreso_usuario.get(r["id"])
        int_usados = max((int(pr.get("intentos_usados") or 1) if pr else 0), intentos_usuario.get(r["id"], 0))
        r["intentos_usados"] = int_usados
        r["intentos_restantes"] = max(0, max_int - int_usados)
        r["bloqueado_intentos"] = int_usados >= max_int
        if pr:
            r["completado"] = True
            r["calificacion"] = pr.get("calificacion") or 0
            r["aprobado"] = bool(pr.get("aprobado"))
            r["fecha_completado"] = pr.get("fecha_completado")
            try:
                r["respuestas_aprendiz"] = json.loads(pr.get("respuestas_json") or "{}") if pr.get("respuestas_json") else None
            except Exception:
                r["respuestas_aprendiz"] = None
            try:
                r["retroalimentacion_mentor"] = json.loads(pr.get("retroalimentacion_json") or "{}") if pr.get("retroalimentacion_json") else {}
            except Exception:
                r["retroalimentacion_mentor"] = {}
        else:
            r["completado"] = False
            r["calificacion"] = 0
            r["aprobado"] = False
            r["respuestas_aprendiz"] = None
            r["retroalimentacion_mentor"] = {}
    return {"status": "success", "data": rows}


@router.post("/api/quizzes/crear")
def crear_quiz_mentor(req: CrearQuizRequest):
    """Permite a un Mentor crear un Quiz para Aprendices o a un Administrador Institucional crear un Quiz para sus Mentores, con límite de intentos y retroalimentación opcional."""
    m = db.execute_query("SELECT id, nombre, rol, organizacion_id FROM usuarios WHERE id = ?", (req.mentor_id,), fetchone=True)
    if not m:
        raise HTTPException(status_code=404, detail="Usuario creador no encontrado.")

    org_id = req.organizacion_id or m.get("organizacion_id")
    preguntas_limpias = []
    for p in (req.preguntas or []):
        item_p = {
            "pregunta": str(p.get("pregunta") or "").strip(),
            "opciones": [str(o or "").strip() for o in (p.get("opciones") or [])],
            "correcta": p.get("correcta", 0),
        }
        retro_p = str(p.get("retroalimentacion") or "").strip()
        if retro_p:
            item_p["retroalimentacion"] = retro_p
        preguntas_limpias.append(item_p)

    pregs_json = json.dumps(preguntas_limpias, ensure_ascii=False)
    rol_creador = str(m.get("rol") or "").strip()
    dest_rol = (req.destinatario_rol or ("Mentor" if rol_creador in ("Administrador", "Super Administrador") else "Aprendiz")).strip()
    if dest_rol not in ("Mentor", "Aprendiz"):
        dest_rol = "Aprendiz"
    col_titulo = (req.coleccion_titulo or "").strip() or None
    max_int = max(1, min(20, int(req.max_intentos or 1)))
    retro_gen = (req.retroalimentacion_general or "").strip() or None

    quiz_id = db.execute_query("""
        INSERT INTO quizzes_evaluaciones (mentor_id, organizacion_id, titulo, tipo, descripcion, duracion_minutos, preguntas_json, destinatario_rol, coleccion_titulo, max_intentos, retroalimentacion_general)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (req.mentor_id, org_id, req.titulo.strip(), req.tipo, req.descripcion, req.duracion_minutos, pregs_json, dest_rol, col_titulo, max_int, retro_gen), return_id=True, commit=True)

    invalidar_cache_metricas()
    try:
        replicador_azure.sincronizar_inmediato(["quizzes_evaluaciones"])
    except Exception:
        pass

    destino_txt = "mentores" if dest_rol == "Mentor" else "aprendices"
    registrar_movimiento(m["nombre"], "Tutorias", "Crear_Quiz_Evaluativo", "EXITO", f"{req.tipo} '{req.titulo}' creado para {destino_txt} (máx. {max_int} intento(s))")
    return {
        "status": "success",
        "quiz_id": quiz_id,
        "max_intentos": max_int,
        "mensaje": f"{req.tipo} '{req.titulo}' publicado exitosamente para tus {destino_txt} ({max_int} intento(s) permitido(s))."
    }


@router.get("/api/admin/convenio/{org_id}/quizzes-mentores")
def obtener_quizzes_y_resultados_mentores_admin(org_id: int):
    """Retorna los quizzes creados por el Administrador Institucional para sus Mentores y la tabla/métricas de resultados por mentor en tiempo real."""
    quizzes = db.execute_query("""
        SELECT q.id, q.mentor_id as creador_id, q.organizacion_id, q.titulo, q.tipo, q.descripcion,
               q.duracion_minutos, q.preguntas_json, q.fecha_creacion, q.coleccion_titulo,
               COALESCE(q.max_intentos, 1) as max_intentos,
               q.retroalimentacion_general,
               u.nombre as creador_nombre
        FROM quizzes_evaluaciones q
        JOIN usuarios u ON u.id = q.mentor_id
        WHERE q.activo = 1
          AND q.organizacion_id = ?
          AND COALESCE(q.destinatario_rol, 'Aprendiz') = 'Mentor'
        ORDER BY q.id DESC
    """, (org_id,), fetchall=True) or []

    mentores = db.execute_query("""
        SELECT id, nombre, correo, foto_perfil
        FROM usuarios
        WHERE organizacion_id = ? AND rol = 'Mentor'
        ORDER BY nombre ASC
    """, (org_id,), fetchall=True) or []

    quiz_ids = [q["id"] for q in quizzes]
    progresos = []
    if quiz_ids:
        ph = ",".join(["?"] * len(quiz_ids))
        progresos = db.execute_query(f"""
            SELECT pq.quiz_id, pq.aprendiz_id as mentor_id, pq.calificacion, pq.aprobado,
                   pq.tiempo_segundos, pq.fecha_completado
            FROM progreso_quizzes pq
            WHERE pq.quiz_id IN ({ph})
        """, tuple(quiz_ids), fetchall=True) or []

    prog_por_quiz = {}
    prog_por_mentor = {}
    for p in progresos:
        prog_por_quiz.setdefault(p["quiz_id"], []).append(p)
        prog_por_mentor.setdefault(p["mentor_id"], []).append(p)

    quizzes_out = []
    for q in quizzes:
        try:
            pregs = json.loads(q.get("preguntas_json") or "[]")
        except Exception:
            pregs = []
        entregas = prog_por_quiz.get(q["id"], [])
        aprobados = sum(1 for e in entregas if e.get("aprobado"))
        prom = round(sum(float(e.get("calificacion") or 0) for e in entregas) / len(entregas), 1) if entregas else 0.0
        quizzes_out.append({
            "id": q["id"],
            "titulo": q["titulo"],
            "tipo": q.get("tipo") or "Quiz",
            "descripcion": q.get("descripcion") or "",
            "coleccion_titulo": q.get("coleccion_titulo") or "Colección Microsoft",
            "duracion_minutos": q.get("duracion_minutos") or 20,
            "total_preguntas": len(pregs),
            "fecha_creacion": q.get("fecha_creacion") or "",
            "creador_nombre": q.get("creador_nombre") or "Administrador",
            "total_entregas": len(entregas),
            "total_aprobados": aprobados,
            "promedio_calificacion": prom,
        })

    resultados_mentores = []
    total_quizzes = len(quizzes_out)
    for m in mentores:
        ents = prog_por_mentor.get(m["id"], [])
        resp_count = len(ents)
        aprob_count = sum(1 for e in ents if e.get("aprobado"))
        prom_m = round(sum(float(e.get("calificacion") or 0) for e in ents) / resp_count, 1) if resp_count > 0 else 0.0
        ultima_fecha = max((str(e.get("fecha_completado") or "") for e in ents), default="") if ents else ""
        if total_quizzes == 0:
            estado = "Sin quizzes"
        elif resp_count == 0:
            estado = "Pendiente"
        elif prom_m >= 70.0 and resp_count >= total_quizzes:
            estado = "Aprobado"
        elif prom_m >= 70.0:
            estado = "En Progreso"
        else:
            estado = "Requiere Refuerzo"
        resultados_mentores.append({
            "mentor_id": m["id"],
            "nombre": m["nombre"],
            "correo": m["correo"],
            "foto_perfil": m.get("foto_perfil"),
            "quizzes_totales": total_quizzes,
            "quizzes_respondidos": resp_count,
            "quizzes_aprobados": aprob_count,
            "promedio_calificacion": prom_m,
            "ultima_fecha": ultima_fecha,
            "estado": estado,
        })

    return {
        "status": "success",
        "quizzes": quizzes_out,
        "resultados_mentores": resultados_mentores,
        "total_mentores": len(mentores),
        "total_quizzes": total_quizzes,
    }


@router.delete("/api/quizzes/{quiz_id}")
def eliminar_quiz_mentor(quiz_id: int):
    """Elimina un quiz o evaluación creado por un mentor"""
    db.execute_query("UPDATE quizzes_evaluaciones SET activo = 0 WHERE id = ?", (quiz_id,), commit=True)
    invalidar_cache_metricas()
    try:
        replicador_azure.sincronizar_inmediato(["quizzes_evaluaciones"])
    except Exception:
        pass
    return {"status": "success", "mensaje": "Quiz eliminado correctamente."}


@router.post("/api/quizzes/{quiz_id}/responder")
def responder_quiz(quiz_id: int, req: ResponderQuizRequest):
    """Permite al estudiante o mentor responder un quiz respetando estrictamente max_intentos, registrando historial en respuestas_quizzes y devolviendo retroalimentación opcional."""
    q = db.execute_query(
        """SELECT id, titulo, preguntas_json, COALESCE(max_intentos, 1) as max_intentos,
                  retroalimentacion_general
           FROM quizzes_evaluaciones WHERE id = ?""",
        (quiz_id,),
        fetchone=True
    )
    if not q:
        raise HTTPException(status_code=404, detail="Quiz no encontrado.")

    preguntas = json.loads(q.get("preguntas_json") or "[]")
    if not preguntas:
        raise HTTPException(status_code=400, detail="Este quiz no contiene preguntas configuradas.")

    max_intentos = max(1, int(q.get("max_intentos") or 1))
    ya_existe = db.execute_query(
        "SELECT id, COALESCE(intentos_usados, 1) as intentos_usados, historial_intentos_json FROM progreso_quizzes WHERE quiz_id = ? AND aprendiz_id = ?",
        (quiz_id, req.aprendiz_id),
        fetchone=True
    )
    cnt_row = db.execute_query(
        "SELECT COUNT(*) as cnt FROM respuestas_quizzes WHERE quiz_id = ? AND usuario_id = ?",
        (quiz_id, req.aprendiz_id),
        fetchone=True
    ) or {}
    intentos_prev = max(
        int(cnt_row.get("cnt") or 0),
        int(ya_existe.get("intentos_usados") or 0) if ya_existe else 0,
    )
    if intentos_prev >= max_intentos:
        raise HTTPException(
            status_code=403,
            detail=f"Has alcanzado el límite máximo de {max_intentos} intento(s) para esta evaluación. Tu calificación definitiva ya quedó registrada."
        )

    total = len(preguntas)
    aciertos = 0
    respuestas_aprendiz = req.respuestas
    detalle_preguntas = []

    for idx, p in enumerate(preguntas):
        resp_dada = ""
        resp_raw_idx = None
        if isinstance(respuestas_aprendiz, list):
            if idx < len(respuestas_aprendiz):
                resp_raw_idx = respuestas_aprendiz[idx]
                resp_dada = str(resp_raw_idx).strip()
        elif isinstance(respuestas_aprendiz, dict):
            resp_raw_idx = respuestas_aprendiz.get(str(idx), respuestas_aprendiz.get(idx, ""))
            resp_dada = str(resp_raw_idx).strip()

        opciones = p.get("opciones") or []
        corr_val = p.get("correcta", p.get("respuesta_correcta", ""))
        es_correcta = False
        if str(resp_dada).lower() == str(corr_val).lower():
            es_correcta = True
        elif isinstance(corr_val, int) and opciones and 0 <= corr_val < len(opciones):
            if str(resp_dada).strip().lower() == str(opciones[corr_val]).strip().lower():
                es_correcta = True
        if es_correcta:
            aciertos += 1

        txt_dada = resp_dada
        try:
            idx_num = int(resp_raw_idx)
            if 0 <= idx_num < len(opciones):
                txt_dada = str(opciones[idx_num])
        except Exception:
            pass
        txt_corr = str(opciones[corr_val]) if (isinstance(corr_val, int) and 0 <= corr_val < len(opciones)) else str(corr_val)
        retro_p = str(p.get("retroalimentacion") or "").strip()

        detalle_preguntas.append({
            "indice": idx,
            "pregunta": p.get("pregunta") or "",
            "respuesta_dada": txt_dada or "Sin responder",
            "respuesta_correcta": txt_corr,
            "es_correcta": es_correcta,
            "retroalimentacion": retro_p,
        })

    calificacion = round((aciertos / max(1, total)) * 100, 1)
    aprobado = 1 if calificacion >= 70.0 else 0
    resp_guardar = json.dumps(respuestas_aprendiz, ensure_ascii=False)
    fecha_ahora = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    nuevo_intento_num = intentos_prev + 1

    # 1. Registrar cada intento en respuestas_quizzes (persistente en Azure SQL)
    db.execute_query(
        """INSERT INTO respuestas_quizzes (
               quiz_id, usuario_id, intento_numero, calificacion, aprobado,
               aciertos, total_preguntas, tiempo_segundos, respuestas_json, fecha_entrega
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (quiz_id, req.aprendiz_id, nuevo_intento_num, calificacion, aprobado, aciertos, total, req.tiempo_segundos, resp_guardar, fecha_ahora),
        commit=True,
    )

    # 2. Actualizar progreso_quizzes (calificación definitiva / vigente + contador de intentos)
    hist_list = []
    if ya_existe and ya_existe.get("historial_intentos_json"):
        try:
            hist_list = json.loads(ya_existe["historial_intentos_json"]) or []
        except Exception:
            hist_list = []
    hist_list.append({
        "intento": nuevo_intento_num,
        "calificacion": calificacion,
        "aprobado": bool(aprobado),
        "fecha": fecha_ahora,
    })
    hist_json = json.dumps(hist_list, ensure_ascii=False)

    if ya_existe:
        db.execute_query("""
            UPDATE progreso_quizzes 
            SET calificacion = ?, aprobado = ?, tiempo_segundos = ?, respuestas_json = ?,
                intentos_usados = ?, historial_intentos_json = ?, fecha_completado = ?
            WHERE id = ?
        """, (calificacion, aprobado, req.tiempo_segundos, resp_guardar, nuevo_intento_num, hist_json, fecha_ahora, ya_existe["id"]), commit=True)
    else:
        db.execute_query("""
            INSERT INTO progreso_quizzes (quiz_id, aprendiz_id, calificacion, aprobado, tiempo_segundos, respuestas_json, intentos_usados, historial_intentos_json, fecha_completado)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (quiz_id, req.aprendiz_id, calificacion, aprobado, req.tiempo_segundos, resp_guardar, nuevo_intento_num, hist_json, fecha_ahora), commit=True)

    # Sumar tiempo al usuario y registrar actividad con su rol real
    u_info = db.execute_query("SELECT rol, racha_semanas FROM usuarios WHERE id = ?", (req.aprendiz_id,), fetchone=True) or {}
    rol_real_usr = u_info.get("rol") or "Aprendiz"
    racha_actual = int(u_info.get("racha_semanas") or 1)
    minutos_sumar = max(5, round(req.tiempo_segundos / 60))
    db.execute_query("""
        UPDATE usuarios 
        SET minutos_dedicados_totales = COALESCE(minutos_dedicados_totales, 0) + ?
        WHERE id = ?
    """, (minutos_sumar, req.aprendiz_id), commit=True)

    db.execute_query("""
        INSERT INTO registro_actividades_tiempo (usuario_id, rol, tipo_actividad, minutos)
        VALUES (?, ?, 'Evaluación / Quiz', ?)
    """, (req.aprendiz_id, rol_real_usr, minutos_sumar), commit=True)

    invalidar_cache_metricas()
    try:
        VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
        replicador_azure.sincronizar_inmediato(["respuestas_quizzes", "progreso_quizzes", "usuarios", "registro_actividades_tiempo"])
    except Exception:
        pass

    retro_gen_txt = (q.get("retroalimentacion_general") or "").strip()
    intentos_restantes = max(0, max_intentos - nuevo_intento_num)
    return {
        "status": "success",
        "calificacion": calificacion,
        "aprobado": bool(aprobado),
        "aciertos": aciertos,
        "total_preguntas": total,
        "racha_semanas": racha_actual,
        "intentos_usados": nuevo_intento_num,
        "max_intentos": max_intentos,
        "intentos_restantes": intentos_restantes,
        "bloqueado_intentos": intentos_restantes == 0,
        "retroalimentacion_general": retro_gen_txt,
        "detalle_preguntas": detalle_preguntas,
        "mensaje": f"¡Evaluación completada! Nota: {calificacion}% ({aciertos}/{total} aciertos) · Intento {nuevo_intento_num} de {max_intentos}."
    }


@router.get("/api/quizzes/{quiz_id}/entregas")
def obtener_entregas_quiz_mentor(quiz_id: int, mentor_id: Optional[int] = None):
    """Retorna el quiz, sus preguntas y las entregas de los aprendices con respuestas y retroalimentación por pregunta."""
    q = db.execute_query(
        "SELECT id, mentor_id, organizacion_id, titulo, tipo, descripcion, duracion_minutos, preguntas_json FROM quizzes_evaluaciones WHERE id = ?",
        (quiz_id,),
        fetchone=True
    )
    if not q:
        raise HTTPException(status_code=404, detail="Quiz no encontrado.")

    try:
        preguntas = json.loads(q.get("preguntas_json") or "[]")
    except Exception:
        preguntas = []

    params = [quiz_id]
    filtro_mentor = ""
    if mentor_id:
        filtro_mentor = " AND u.mentor_id = ?"
        params.append(mentor_id)

    entregas_raw = db.execute_query(f"""
        SELECT pq.id as progreso_id, pq.aprendiz_id, pq.calificacion, pq.aprobado,
               pq.tiempo_segundos, pq.respuestas_json, pq.retroalimentacion_json, pq.fecha_completado,
               u.nombre as aprendiz_nombre, u.correo as aprendiz_correo, u.foto_perfil as aprendiz_foto
        FROM progreso_quizzes pq
        JOIN usuarios u ON u.id = pq.aprendiz_id
        WHERE pq.quiz_id = ? {filtro_mentor}
        ORDER BY pq.fecha_completado DESC
    """, tuple(params), fetchall=True) or []

    entregas = []
    for e in entregas_raw:
        try:
            resps = json.loads(e.get("respuestas_json") or "{}")
        except Exception:
            resps = {}
        try:
            retro = json.loads(e.get("retroalimentacion_json") or "{}") if e.get("retroalimentacion_json") else {}
        except Exception:
            retro = {}
        entregas.append({
            "progreso_id": e["progreso_id"],
            "aprendiz_id": e["aprendiz_id"],
            "aprendiz_nombre": e["aprendiz_nombre"],
            "aprendiz_correo": e["aprendiz_correo"],
            "aprendiz_foto": e.get("aprendiz_foto") or "",
            "calificacion": float(e.get("calificacion") or 0.0),
            "aprobado": bool(e.get("aprobado")),
            "fecha_completado": e.get("fecha_completado") or "",
            "respuestas": resps,
            "retroalimentacion": retro
        })

    return {
        "status": "success",
        "quiz": {
            "id": q["id"],
            "titulo": q["titulo"],
            "tipo": q.get("tipo") or "Quiz",
            "descripcion": q.get("descripcion") or "",
            "preguntas": preguntas
        },
        "entregas": entregas
    }


@router.post("/api/quizzes/{quiz_id}/retroalimentacion")
def guardar_retroalimentacion_quiz(quiz_id: int, req: GuardarRetroalimentacionQuizReq):
    """Permite al Mentor escribir retroalimentación personalizada debajo de cualquier pregunta de un aprendiz."""
    pq = db.execute_query(
        "SELECT id FROM progreso_quizzes WHERE quiz_id = ? AND aprendiz_id = ?",
        (quiz_id, req.aprendiz_id),
        fetchone=True
    )
    if not pq:
        raise HTTPException(status_code=404, detail="No se encontró una entrega de este aprendiz para el quiz seleccionado.")

    limpia = {str(k): str(v).strip() for k, v in (req.retroalimentacion or {}).items() if str(v).strip()}
    retro_json = json.dumps(limpia, ensure_ascii=False)
    db.execute_query(
        "UPDATE progreso_quizzes SET retroalimentacion_json = ? WHERE id = ?",
        (retro_json, pq["id"]),
        commit=True
    )
    try:
        VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
        replicador_azure.sincronizar_inmediato(["progreso_quizzes"])
    except Exception:
        pass
    registrar_movimiento("Mentor", "Quizzes", "Guardar_Retroalimentacion", "EXITO", f"Feedback guardado para aprendiz #{req.aprendiz_id} en quiz #{quiz_id}")
    return {
        "status": "success",
        "mensaje": "✓ Retroalimentación guardada y visible inmediatamente para el aprendiz.",
        "retroalimentacion": limpia
    }


@router.post("/api/aprendiz/{usuario_id}/actualizar-racha")
def actualizar_racha_aprendiz(usuario_id: int):
    """Actualiza y avanza la racha semanal del aprendiz según su actividad continua"""
    u = db.execute_query("SELECT id, nombre, rol, racha_semanas, ultima_semana_racha FROM usuarios WHERE id = ?", (usuario_id,), fetchone=True)
    if not u:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    
    current_week = datetime.now().strftime("%Y-W%W")
    racha_actual = u.get("racha_semanas") or 0
    ultima_sem = u.get("ultima_semana_racha")
    
    if ultima_sem != current_week:
        nueva_racha = racha_actual + 1
        db.execute_query(
            "UPDATE usuarios SET racha_semanas = ?, ultima_semana_racha = ? WHERE id = ?",
            (nueva_racha, current_week, usuario_id),
            commit=True
        )
        msg = f"¡Excelente progreso! Tu racha semanal se ha incrementado a {nueva_racha} semanas."
    else:
        nueva_racha = racha_actual
        msg = f"Tu racha para esta semana está al día ({nueva_racha} semanas acumuladas)."
        
    desbloqueado = (nueva_racha >= 5) or (u.get("rol") in ("Mentor", "Administrador", "Super Administrador"))
    registrar_audit_log_real(tenant_id=0, usuario_afectado=u["nombre"], accion="ACTUALIZAR_RACHA", detalles=f"Racha={nueva_racha} semanas ({current_week})", origen="APRENDIZ", sincronizar=False)
    try:
        replicador_azure.sincronizar_inmediato(["usuarios", "audit_logs"])
    except Exception:
        pass
    registrar_movimiento(u["nombre"], "Academico", "Actualizar_Racha_Semanal", "EXITO", f"Racha: {nueva_racha} semanas (Semana {current_week})")
    
    return {
        "status": "success",
        "racha_semanas": nueva_racha,
        "desbloqueado": desbloqueado,
        "mensaje": msg
    }


@router.post("/api/aprendiz/completar-test")
def completar_test_aprendiz(datos: CompletarTestRequest):
    """Calcula la calificación, registra en progreso_cursos y guarda auditoría"""
    porcentaje = round((datos.respuestas_correctas / max(1, datos.total_preguntas)) * 100, 1)
    
    existe = db.execute_query(
        "SELECT id, tiempo_dedicado_minutos, porcentaje_avance FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?",
        (datos.usuario_id, datos.curso_id),
        fetchone=True
    )
    if existe:
        tiempo_previo = existe.get("tiempo_dedicado_minutos") or 0
        nuevo_tiempo = tiempo_previo + (datos.tiempo_dedicado_minutos or 20)
        nuevo_avance = max(float(existe.get("porcentaje_avance") or 0), porcentaje)
        db.execute_query(
            "UPDATE progreso_cursos SET porcentaje_avance = ?, tiempo_dedicado_minutos = ? WHERE id = ?",
            (nuevo_avance, nuevo_tiempo, existe["id"]),
            commit=True
        )
    else:
        nuevo_avance = porcentaje
        db.execute_query(
            "INSERT INTO progreso_cursos (usuario_id, curso_id, porcentaje_avance, tiempo_dedicado_minutos) VALUES (?, ?, ?, ?)",
            (datos.usuario_id, datos.curso_id, porcentaje, datos.tiempo_dedicado_minutos or 20),
            commit=True
        )

    u_quiz = db.execute_query("SELECT organizacion_id, correo, rol FROM usuarios WHERE id = ?", (datos.usuario_id,), fetchone=True) or {}
    mat_quiz = db.execute_query("SELECT titulo FROM material_capacitacion WHERE id = ?", (datos.curso_id,), fetchone=True) or {}
    titulo_quiz = mat_quiz.get("titulo") or f"Evaluación Curso #{datos.curso_id}"
    try:
        db.execute_query(
            """INSERT INTO quizzes_evaluativos
               (usuario_id, organizacion_id, curso_id, titulo_quiz, respuestas_correctas, total_preguntas, calificacion, aprobado, tiempo_minutos, fecha_entrega)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, DATETIME('now', 'localtime'))""",
            (
                datos.usuario_id,
                u_quiz.get("organizacion_id"),
                datos.curso_id,
                titulo_quiz,
                datos.respuestas_correctas,
                datos.total_preguntas,
                porcentaje,
                1 if porcentaje >= 60 else 0,
                datos.tiempo_dedicado_minutos or 20,
            ),
            commit=True
        )
        registrar_actividad_modulo_tiempo(
            usuario_id=datos.usuario_id,
            organizacion_id=u_quiz.get("organizacion_id"),
            correo=u_quiz.get("correo") or f"Usuario_{datos.usuario_id}",
            rol=u_quiz.get("rol") or "Aprendiz",
            detalle=f"Quiz completado: {titulo_quiz} ({porcentaje}%)",
            minutos=datos.tiempo_dedicado_minutos or 20,
        )
        replicador_azure.sincronizar_inmediato(["progreso_cursos", "quizzes_evaluativos", "registro_actividad_tiempo"])
    except Exception as e_qz:
        print(f">> [QUIZ-DB] Aviso guardando quizzes_evaluativos: {e_qz}", flush=True)

    registrar_movimiento(
        u_quiz.get("correo") or f"Usuario_{datos.usuario_id}",
        "Evaluacion_Test",
        "Test_Completado",
        "EXITO" if porcentaje >= 60 else "REPROBADO",
        f"{titulo_quiz}: {datos.respuestas_correctas}/{datos.total_preguntas} ({porcentaje}%)"
    )

    return {
        "status": "success",
        "mensaje": f"Test completado: {datos.respuestas_correctas}/{datos.total_preguntas} respuestas correctas ({porcentaje}%). Progreso guardado.",
        "porcentaje_obtenido": porcentaje,
        "aprobado": porcentaje >= 60
    }


@router.post("/api/superadmin/material/crear")
def crear_material(datos: CrearMaterialReq):
    """
    Permite crear y guardar colecciones en el catálogo global sin necesidad de asignarlas de inmediato a una institución,
    o asignarlas opcionalmente al momento de creación, sincronizando en tiempo real con Azure SQL.
    """
    t_mod = int(datos.total_modulos or 3)
    titulo_limpio = datos.titulo.strip()
    enlace_limpio = datos.enlace_url.strip()
    rol_dest = (datos.rol_destino or "Todos").strip()

    org_id_val = None
    if datos.organizacion_id is not None and str(datos.organizacion_id).strip() not in ("", "0", "null", "None"):
        try:
            org_id_val = int(datos.organizacion_id)
        except Exception:
            org_id_val = None

    query_insert = """
        INSERT INTO material_capacitacion (titulo, tipo_material, enlace_url, rol_destino, total_modulos, descripcion_modulos, oculto_catalogo_global)
        VALUES (?, ?, ?, ?, ?, ?, 0)
    """
    mat_id = db.execute_query(
        query_insert,
        (titulo_limpio, datos.tipo_material, enlace_limpio, rol_dest, t_mod, datos.descripcion_modulos),
        return_id=True,
        commit=True
    )
    if not mat_id:
        row = db.execute_query(
            "SELECT id FROM material_capacitacion WHERE titulo = ? AND enlace_url = ? ORDER BY id DESC",
            (titulo_limpio, enlace_limpio),
            fetchone=True
        )
        if row:
            mat_id = row["id"]

    if mat_id and org_id_val:
        etiqueta_map = {
            "Mentor": "Para Mentores",
            "Mentores": "Para Mentores",
            "Para Mentores": "Para Mentores",
            "Aprendiz": "Para Aprendices",
            "Aprendices": "Para Aprendices",
            "Para Aprendices": "Para Aprendices",
        }
        etiqueta_val = etiqueta_map.get(rol_dest, "Para Todos")
        ahora_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        db.execute_query(
            """INSERT INTO asignacion_material (
                   material_id, organizacion_id, destinatario_tipo, etiqueta_destino, fecha_asignacion,
                   titulo_snapshot, enlace_url_snapshot, total_modulos_snapshot, tipo_material_snapshot
               ) VALUES (?, ?, 'Institución', ?, ?, ?, ?, ?, ?)""",
            (mat_id, org_id_val, etiqueta_val, ahora_str, titulo_limpio, enlace_limpio, t_mod, datos.tipo_material),
            commit=True
        )
        org_row = db.execute_query("SELECT nombre FROM organizaciones WHERE id = ?", (org_id_val,), fetchone=True)
        org_nom = org_row["nombre"] if org_row else f"Institución #{org_id_val}"
        db.execute_query(
            """INSERT INTO historial_envios_colecciones (
                   material_id, titulo_coleccion, enlace_url, tipo_material, total_modulos,
                   organizacion_id, organizacion_nombre, destinatario_tipo, destinatario_id,
                   etiqueta_destino, remitente_rol, fecha_envio
               ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Institución', 0, ?, 'Super Administrador', ?)""",
            (mat_id, titulo_limpio, enlace_limpio, datos.tipo_material, t_mod, org_id_val, org_nom, etiqueta_val, ahora_str),
            commit=True
        )
        try:
            db.execute_query(
                """INSERT INTO envios_colecciones (
                       material_id, titulo_coleccion, enlace_url, tipo_material, total_modulos,
                       organizacion_id, organizacion_nombre, destinatario_tipo, destinatario_id,
                       etiqueta_destino, remitente_rol, fecha_envio
                   ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Institución', 0, ?, 'Super Administrador', ?)""",
                (mat_id, titulo_limpio, enlace_limpio, datos.tipo_material, t_mod, org_id_val, org_nom, etiqueta_val, ahora_str),
                commit=True
            )
        except Exception:
            pass

    try:
        VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
        replicador_azure.sincronizar_inmediato(["material_capacitacion", "asignacion_material", "historial_envios_colecciones", "envios_colecciones"])
    except Exception:
        pass

    registrar_movimiento("SuperAdmin", "Material", "Crear_Material", "EXITO", f"Título: {titulo_limpio} - ID: {mat_id} - Módulos: {t_mod}")
    return {
        "status": "success",
        "mensaje": "✓ Colección guardada en el Catálogo Global y sincronizada en tiempo real con Azure SQL.",
        "id": mat_id
    }


@router.put("/api/superadmin/material/{material_id}")
@router.put("/api/material/{material_id}")
def actualizar_material(material_id: int, datos: ActualizarMaterialReq):
    """Permite editar una colección existente en el catálogo y sincroniza los cambios en tiempo real con Azure SQL"""
    mat = db.execute_query("SELECT * FROM material_capacitacion WHERE id = ?", (material_id,), fetchone=True)
    if not mat:
        raise HTTPException(status_code=404, detail="La colección no existe en el catálogo.")

    titulo_limpio = (datos.titulo or mat.get("titulo") or "").strip()
    tipo_limpio = (datos.tipo_material or mat.get("tipo_material") or "Colección Microsoft").strip()
    enlace_limpio = (datos.enlace_url or mat.get("enlace_url") or "").strip()
    rol_dest = (datos.rol_destino or mat.get("rol_destino") or "Todos").strip()
    t_mod = int(datos.total_modulos or mat.get("total_modulos") or 3)
    desc_mod = datos.descripcion_modulos if datos.descripcion_modulos is not None else mat.get("descripcion_modulos")

    db.execute_query(
        """UPDATE material_capacitacion
           SET titulo = ?, tipo_material = ?, enlace_url = ?, rol_destino = ?, total_modulos = ?, descripcion_modulos = ?
           WHERE id = ?""",
        (titulo_limpio, tipo_limpio, enlace_limpio, rol_dest, t_mod, desc_mod, material_id),
        commit=True
    )

    # Aislamiento por Instantánea (Snapshot): editar en el Catálogo Maestro NO altera retroactivamente
    # las colecciones ya enviadas a instituciones (asignacion_material / envios_colecciones / historial_envios_colecciones).
    try:
        VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
        replicador_azure.sincronizar_inmediato(["material_capacitacion"])
    except Exception:
        pass

    registrar_movimiento("SuperAdmin", "Material", "Editar_Material", "EXITO", f"Colección maestra editada #{material_id}: {titulo_limpio} ({t_mod} módulos)")
    return {
        "status": "success",
        "mensaje": f"✓ Colección '{titulo_limpio}' actualizada únicamente en el Catálogo Maestro (los envíos previos a instituciones permanecen intactos).",
        "id": material_id
    }


@router.post("/api/superadmin/progreso/actualizar-modulos")
def actualizar_progreso_modulos(datos: ActualizarProgresoModulosReq):
    """Permite al SuperAdmin actualizar o simular el progreso granular de módulos de un aprendiz en una colección"""
    mat = db.execute_query("SELECT id, titulo, COALESCE(total_modulos, 3) as total_modulos FROM material_capacitacion WHERE id = ?", (datos.curso_id,), fetchone=True)
    if not mat:
        raise HTTPException(status_code=404, detail="Colección no encontrada.")

    usr = db.execute_query("SELECT id, nombre, correo, rol, organizacion_id FROM usuarios WHERE id = ?", (datos.usuario_id,), fetchone=True)
    if not usr:
        raise HTTPException(status_code=404, detail="Usuario aprendiz no encontrado.")

    snap_tot = db.execute_query(
        "SELECT MAX(total_modulos_snapshot) as tot FROM asignacion_material WHERE material_id = ? AND organizacion_id = ?",
        (datos.curso_id, usr.get("organizacion_id") or 0),
        fetchone=True,
    )
    t_mod = int((snap_tot or {}).get("tot") or mat["total_modulos"] or 3)
    m_comp = max(0, min(datos.modulos_completados, t_mod))
    pct = round((m_comp / max(1, t_mod)) * 100, 1)

    if m_comp == 0:
        estado = "No Iniciado"
    elif m_comp >= t_mod:
        estado = "Completado"
    else:
        estado = "En Progreso"

    mins_add = int(datos.tiempo_dedicado_minutos or 15)
    existe = db.execute_query("SELECT id, tiempo_dedicado_minutos FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?", (datos.usuario_id, datos.curso_id), fetchone=True)
    if existe:
        nuevo_tiempo = (existe.get("tiempo_dedicado_minutos") or 0) + mins_add
        db.execute_query("""
            UPDATE progreso_cursos 
            SET modulos_completados = ?, porcentaje_avance = ?, tiempo_dedicado_minutos = ?, estado = ?, fecha_actualizacion = DATETIME('now', 'localtime')
            WHERE id = ?
        """, (m_comp, pct, nuevo_tiempo, estado, existe["id"]), commit=True)
    else:
        db.execute_query("""
            INSERT INTO progreso_cursos (usuario_id, curso_id, modulos_completados, porcentaje_avance, tiempo_dedicado_minutos, estado, fecha_actualizacion)
            VALUES (?, ?, ?, ?, ?, ?, DATETIME('now', 'localtime'))
        """, (datos.usuario_id, datos.curso_id, m_comp, pct, mins_add, estado), commit=True)

    ahora_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db.execute_query(
        """INSERT INTO registro_actividad_tiempo
           (usuario_id, organizacion_id, correo, rol, tipo_evento, detalle, hora_entrada, hora_salida, duracion_minutos, ip_origen, estado)
           VALUES (?, ?, ?, ?, 'MODULO_COMPLETADO', ?, ?, ?, ?, '127.0.0.1', 'FINALIZADO')""",
        (datos.usuario_id, usr.get("organizacion_id"), usr.get("correo") or "", usr.get("rol") or "Aprendiz",
         f"Avance en {mat['titulo']}: {m_comp}/{t_mod} módulos ({pct}%)", ahora_str, ahora_str, float(mins_add)),
        commit=True,
    )
    registrar_audit_log_real(
        tenant_id=usr.get("organizacion_id"),
        usuario_afectado=usr.get("correo") or usr["nombre"],
        accion="ACTUALIZAR_PROGRESO_MODULOS",
        detalles=f"{mat['titulo']}: {m_comp}/{t_mod} ({pct}%)",
        origen="APRENDIZ_PROGRESO",
        sincronizar=False,
    )
    invalidar_cache_metricas()
    try:
        replicador_azure.sincronizar_inmediato(["progreso_cursos", "registro_actividad_tiempo", "audit_logs"])
    except Exception:
        pass

    registrar_movimiento(
        "SuperAdmin", "Progreso_Modulos", "Actualizar_Avance", "EXITO",
        f"Estudiante '{usr['nombre']}' en '{mat['titulo']}': {m_comp}/{t_mod} módulos ({pct}%)"
    )

    return {
        "status": "success",
        "mensaje": f"✓ Progreso actualizado: {m_comp} de {t_mod} módulos completados ({pct}% - {estado}).",
        "modulos_completados": m_comp,
        "total_modulos": t_mod,
        "porcentaje_avance": pct,
        "estado": estado
    }


@router.delete("/api/superadmin/material/{material_id}")
@router.delete("/api/material/{material_id}")
def eliminar_material(material_id: int, request: Request, eliminar_permanente: Optional[bool] = False):
    """
    Limpieza inteligente del Catálogo Global del Superadministrador:
    - Si la colección YA fue enviada a al menos una institución, la oculta/limpia del entorno global del Superadministrador
      (oculto_catalogo_global = 1) para ahorrar espacio visual, pero PRESERVA intacta la copia de la institución
      (asignacion_material y progreso_cursos) y el historial de envío (historial_envios_colecciones) para evitar envíos duplicados futuros.
    - Si la colección AÚN NO ha sido enviada a ninguna institución, la elimina del catálogo global con respaldo en Bóveda Legal.
    """
    mat = db.execute_query("SELECT * FROM material_capacitacion WHERE id = ?", (material_id,), fetchone=True)
    if not mat:
        raise HTTPException(status_code=404, detail="El material o colección no existe en el catálogo.")

    asigs = db.execute_query("SELECT * FROM asignacion_material WHERE material_id = ? AND organizacion_id IS NOT NULL", (material_id,), fetchall=True) or []
    hist_envios = db.execute_query("SELECT * FROM historial_envios_colecciones WHERE material_id = ?", (material_id,), fetchall=True) or []
    progs = db.execute_query("SELECT * FROM progreso_cursos WHERE curso_id = ?", (material_id,), fetchall=True) or []
    ip_cliente = obtener_ip_cliente(request) if request else "127.0.0.1"
    crear_snapshot_boveda_legal(
        operacion_origen="LIMPIEZA_COLECCION_CATALOGO_GLOBAL",
        entidad_afectada="material_capacitacion",
        entidad_id=material_id,
        entidad_nombre=mat["titulo"],
        correo_responsable="alexander.nino.583@gmail.com",
        direccion_ip=ip_cliente,
        datos_respaldo={
            "coleccion": dict(mat),
            "asignaciones": [dict(a) for a in asigs],
            "historial_envios": [dict(h) for h in hist_envios],
            "progresos_aprendices": [dict(p) for p in progs]
        }
    )

    ya_enviada_a_institucion = len(asigs) > 0 or len(hist_envios) > 0

    if ya_enviada_a_institucion and not eliminar_permanente:
        # Limpiar del catálogo global del Superadministrador manteniendo la colección activa en las instituciones que la recibieron
        db.execute_query(
            "UPDATE material_capacitacion SET oculto_catalogo_global = 1 WHERE id = ?",
            (material_id,),
            commit=True
        )
        try:
            VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
            replicador_azure.sincronizar_inmediato([
                "material_capacitacion",
                "asignacion_material",
                "historial_envios_colecciones",
                "boveda_legal_snapshots"
            ])
        except Exception:
            pass
        registrar_movimiento(
            "SuperAdmin", "Material", "Limpiar_Catalogo_Global", "EXITO",
            f"Colección '{mat['titulo']}' (ID {material_id}) retirada del catálogo global (conservada en {len(asigs) or len(hist_envios)} institución(es) y en historial anti-duplicados)"
        )
        return {
            "status": "success",
            "modo": "limpieza_catalogo_global",
            "mensaje": f"✓ Colección '{mat['titulo']}' retirada de tu Catálogo Global para liberar espacio. Las instituciones que ya la recibieron conservan su acceso y el registro de fecha de envío se mantiene activo."
        }

    # Si no había sido enviada a ninguna institución, eliminar del catálogo
    db.execute_query("DELETE FROM asignacion_material WHERE material_id = ?", (material_id,), commit=True)
    db.execute_query("DELETE FROM progreso_cursos WHERE curso_id = ?", (material_id,), commit=True)
    try:
        replicador_azure.registrar_borrado("material_capacitacion", material_id)
    except Exception:
        pass
    db.execute_query("DELETE FROM material_capacitacion WHERE id = ?", (material_id,), commit=True)

    try:
        VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
        replicador_azure.sincronizar_inmediato([
            "progreso_cursos",
            "asignacion_material",
            "material_capacitacion",
            "boveda_legal_snapshots"
        ])
    except Exception:
        pass

    registrar_movimiento("SuperAdmin", "Material", "Eliminar_Material", "EXITO", f"Colección eliminada: '{mat['titulo']}' (ID {material_id})")
    return {
        "status": "success",
        "modo": "eliminada_sin_envios",
        "mensaje": f"✓ Colección '{mat['titulo']}' eliminada del catálogo y sincronizada en Azure SQL."
    }


@router.get("/api/superadmin/aprendiz/{usuario_id}/desglose-cursos")
def obtener_desglose_cursos_aprendiz(usuario_id: int):
    """Retorna el detalle curso a curso y quizzes de un estudiante para el SuperAdmin y Mentores (Solo Lectura)"""
    u = db.execute_query("""
        SELECT u.id, u.nombre, u.correo, u.rol, u.organizacion_id, u.mentor_id, u.foto_perfil, o.nombre as organizacion_nombre,
               m.nombre as mentor_nombre, m.foto_perfil as mentor_foto_perfil
        FROM usuarios u
        LEFT JOIN organizaciones o ON u.organizacion_id = o.id
        LEFT JOIN usuarios m ON u.mentor_id = m.id
        WHERE u.id = ?
    """, (usuario_id,), fetchone=True)
    if not u:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    query = """
        SELECT m.id as curso_id, m.titulo, m.tipo_material, m.enlace_url,
               COALESCE(m.total_modulos, 3) as total_modulos,
               COALESCE(p.modulos_completados, 0) as modulos_completados,
               COALESCE(p.porcentaje_avance, 0) as porcentaje_avance,
               COALESCE(p.tiempo_dedicado_minutos, 0) as tiempo_dedicado_minutos,
               COALESCE(p.estado, 'No Iniciado') as estado
        FROM material_capacitacion m
        LEFT JOIN progreso_cursos p ON p.curso_id = m.id AND p.usuario_id = ?
        WHERE (m.rol_destino != 'Mentor' OR m.rol_destino IS NULL)
        GROUP BY m.id, m.titulo, m.tipo_material, m.enlace_url, m.total_modulos, p.modulos_completados, p.porcentaje_avance, p.tiempo_dedicado_minutos, p.estado
        ORDER BY m.id ASC
    """
    desglose = db.execute_query(query, (usuario_id,), fetchall=True) or []
    certs_desg = db.execute_query(
        """SELECT id, coleccion_id, modulo_numero, archivo_pdf_nombre,
                  COALESCE(estado_validacion, 'Subido') as estado_validacion,
                  fecha_subida, validado_por_nombre, fecha_validacion
           FROM certificados_modulos
           WHERE usuario_id = ?
           ORDER BY modulo_numero ASC, id DESC""",
        (usuario_id,),
        fetchall=True,
    ) or []
    certs_map_desg = {}
    for cd in certs_desg:
        cid = cd["coleccion_id"]
        mnum = int(cd["modulo_numero"] or 0)
        certs_map_desg.setdefault(cid, {})
        if mnum not in certs_map_desg[cid]:
            certs_map_desg[cid][mnum] = cd
    for d in desglose:
        mc_map = certs_map_desg.get(d["curso_id"], {})
        d["certificados_modulos"] = [mc_map[k] for k in sorted(mc_map.keys())]
    
    total = len(desglose)
    sum_avance = sum(float(d.get("porcentaje_avance", 0)) for d in desglose)
    promedio = round(sum_avance / total, 1) if total > 0 else 0.0
    total_min = sum(int(d.get("tiempo_dedicado_minutos", 0)) for d in desglose)
    cursos_completados = sum(1 for d in desglose if float(d.get("porcentaje_avance", 0)) >= 80)

    # Quizzes asignados y realizados por el estudiante
    m_id = u.get("mentor_id") or 0
    org_id = u.get("organizacion_id") or 0
    quizzes_raw = db.execute_query("""
        SELECT q.id, q.titulo, q.tipo, q.descripcion, q.duracion_minutos, q.fecha_creacion,
               COALESCE(q.max_intentos, 1) as max_intentos,
               men.nombre as mentor_nombre,
               pq.id as intento_id, pq.calificacion, pq.aprobado, pq.tiempo_segundos, pq.fecha_completado,
               COALESCE(pq.intentos_usados, CASE WHEN pq.id IS NOT NULL THEN 1 ELSE 0 END) as intentos_usados
        FROM quizzes_evaluaciones q
        LEFT JOIN usuarios men ON q.mentor_id = men.id
        LEFT JOIN progreso_quizzes pq ON pq.quiz_id = q.id AND pq.aprendiz_id = ?
        WHERE q.activo = 1 AND COALESCE(q.destinatario_rol, 'Aprendiz') = 'Aprendiz' AND (q.mentor_id = ? OR q.organizacion_id = ? OR pq.id IS NOT NULL)
        ORDER BY q.id ASC
    """, (usuario_id, m_id, org_id), fetchall=True) or []

    quizzes_list = []
    for qz in quizzes_raw:
        intento = qz.get("intento_id") is not None
        segundos = int(qz.get("tiempo_segundos") or 0)
        if intento:
            mins = segundos // 60
            segs = segundos % 60
            tiempo_fmt = f"{mins}m {segs}s" if mins > 0 else f"{segs}s"
        else:
            tiempo_fmt = "Pendiente"
            
        quizzes_list.append({
            "id": qz["id"],
            "titulo": qz["titulo"],
            "tipo": qz.get("tipo") or "Quiz",
            "descripcion": qz.get("descripcion") or "",
            "duracion_minutos": qz.get("duracion_minutos", 15),
            "mentor_nombre": qz.get("mentor_nombre") or "Mentor Asignado",
            "calificacion": round(float(qz.get("calificacion") or 0), 1) if intento else None,
            "aprobado": bool(qz.get("aprobado")) if intento else False,
            "tiempo_segundos": segundos,
            "tiempo_formateado": tiempo_fmt,
            "fecha_completado": qz.get("fecha_completado"),
            "max_intentos": max(1, int(qz.get("max_intentos") or 1)),
            "intentos_usados": int(qz.get("intentos_usados") or 0),
            "estado": "Completado" if intento else "Pendiente"
        })

    quizzes_totales = len(quizzes_list)
    quizzes_completados = sum(1 for q in quizzes_list if q["estado"] == "Completado")
    quizzes_aprobados = sum(1 for q in quizzes_list if q["aprobado"])
    promedio_quizzes = round(sum(q["calificacion"] for q in quizzes_list if q["calificacion"] is not None) / quizzes_completados, 1) if quizzes_completados > 0 else 0.0

    return {
        "status": "success",
        "usuario": u,
        "promedio_general": promedio,
        "total_minutos": total_min,
        "cursos_completados": cursos_completados,
        "total_cursos": total,
        "cursos": desglose,
        "quizzes": quizzes_list,
        "quizzes_totales": quizzes_totales,
        "quizzes_completados": quizzes_completados,
        "quizzes_aprobados": quizzes_aprobados,
        "promedio_quizzes": promedio_quizzes
    }


def _recalcular_progreso_desde_certificados(usuario_id: int, coleccion_id: int):
    """Recalcula modulos_completados y porcentaje_avance en progreso_cursos respetando total_modulos_snapshot de la institución del usuario."""
    u_org = db.execute_query("SELECT organizacion_id FROM usuarios WHERE id = ?", (usuario_id,), fetchone=True) or {}
    org_id_u = u_org.get("organizacion_id")
    tot_mod = 3
    if org_id_u:
        asig_snap = db.execute_query(
            "SELECT MAX(total_modulos_snapshot) as tm FROM asignacion_material WHERE material_id = ? AND organizacion_id = ?",
            (coleccion_id, org_id_u),
            fetchone=True,
        )
        if asig_snap and asig_snap.get("tm"):
            tot_mod = max(1, int(asig_snap["tm"]))
        else:
            mat = db.execute_query("SELECT COALESCE(total_modulos, 3) as total_modulos FROM material_capacitacion WHERE id = ?", (coleccion_id,), fetchone=True)
            tot_mod = max(1, int((mat or {}).get("total_modulos") or 3))
    else:
        mat = db.execute_query("SELECT COALESCE(total_modulos, 3) as total_modulos FROM material_capacitacion WHERE id = ?", (coleccion_id,), fetchone=True)
        tot_mod = max(1, int((mat or {}).get("total_modulos") or 3))
    filas = db.execute_query(
        """SELECT DISTINCT modulo_numero
           FROM certificados_modulos
           WHERE usuario_id = ? AND coleccion_id = ?
             AND COALESCE(estado_validacion, 'Subido') IN ('Subido', 'Validado')""",
        (usuario_id, coleccion_id),
        fetchall=True,
    ) or []
    mod_comp = min(tot_mod, len(filas))
    pct = min(100.0, round((mod_comp / tot_mod) * 100.0, 1))
    estado = "Completado" if pct >= 100.0 else ("En Progreso" if mod_comp > 0 else "No Iniciado")
    ahora_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    existe_p = db.execute_query(
        "SELECT id, tiempo_dedicado_minutos FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?",
        (usuario_id, coleccion_id),
        fetchone=True,
    )
    if existe_p:
        db.execute_query(
            """UPDATE progreso_cursos
               SET modulos_completados = ?, porcentaje_avance = ?, estado = ?, fecha_actualizacion = ?
               WHERE id = ?""",
            (mod_comp, pct, estado, ahora_str, existe_p["id"]),
            commit=True,
        )
    else:
        db.execute_query(
            """INSERT INTO progreso_cursos (usuario_id, curso_id, modulos_completados, porcentaje_avance, tiempo_dedicado_minutos, estado, fecha_actualizacion)
               VALUES (?, ?, ?, ?, 15, ?, ?)""",
            (usuario_id, coleccion_id, mod_comp, pct, estado, ahora_str),
            commit=True,
        )
    return mod_comp, tot_mod, pct, estado


@router.post("/api/aprendiz/modulos/subir-certificado")
def subir_certificado_modulo_pdf(req: SubirCertificadoModuloReq):
    """Almacena un certificado estrictamente en formato PDF (.pdf) por módulo en Azure SQL y recalcula progreso al instante."""
    nombre_archivo = (req.archivo_pdf_nombre or "").strip()
    if not nombre_archivo.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Solo se permiten certificados en formato PDF (.pdf).")

    raw_data = (req.archivo_pdf_data or "").strip()
    if not raw_data:
        raise HTTPException(status_code=400, detail="El archivo PDF está vacío.")

    b64_payload = raw_data.split(",", 1)[1] if "," in raw_data else raw_data
    try:
        pdf_bytes = base64.b64decode(b64_payload, validate=False)
    except Exception:
        raise HTTPException(status_code=400, detail="El archivo PDF enviado no es válido.")

    if not pdf_bytes.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Formato rechazado: el archivo debe ser un documento PDF genuino (.pdf).")
    if len(pdf_bytes) > 8 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="El certificado PDF supera el límite máximo permitido de 8 MB.")

    u = db.execute_query("SELECT id, nombre, correo FROM usuarios WHERE id = ?", (req.usuario_id,), fetchone=True)
    if not u:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    mat = db.execute_query("SELECT id, titulo, COALESCE(total_modulos, 3) as total_modulos FROM material_capacitacion WHERE id = ?", (req.coleccion_id,), fetchone=True)
    if not mat:
        raise HTTPException(status_code=404, detail="Colección no encontrada.")

    mod_num = int(req.modulo_numero or 1)
    if mod_num < 1 or mod_num > max(1, int(mat.get("total_modulos") or 3)):
        raise HTTPException(status_code=400, detail="Número de módulo fuera de rango para esta colección.")

    ahora_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    data_norm = raw_data if raw_data.startswith("data:application/pdf;base64,") else f"data:application/pdf;base64,{b64_payload}"

    prev = db.execute_query(
        "SELECT id FROM certificados_modulos WHERE usuario_id = ? AND coleccion_id = ? AND modulo_numero = ?",
        (req.usuario_id, req.coleccion_id, mod_num),
        fetchone=True,
    )
    if prev:
        db.execute_query(
            """UPDATE certificados_modulos
               SET archivo_pdf_nombre = ?, archivo_pdf_data = ?, estado_validacion = 'Subido',
                   fecha_subida = ?, validado_por_id = NULL, validado_por_nombre = NULL, fecha_validacion = NULL
               WHERE id = ?""",
            (nombre_archivo, data_norm, ahora_str, prev["id"]),
            commit=True,
        )
        cert_id = prev["id"]
    else:
        cert_id = db.execute_query(
            """INSERT INTO certificados_modulos (
                   usuario_id, coleccion_id, modulo_numero, archivo_pdf_nombre,
                   archivo_pdf_data, estado_validacion, fecha_subida
               ) VALUES (?, ?, ?, ?, ?, 'Subido', ?)""",
            (req.usuario_id, req.coleccion_id, mod_num, nombre_archivo, data_norm, ahora_str),
            return_id=True,
            commit=True,
        )

    mod_comp, tot_mod, pct, estado = _recalcular_progreso_desde_certificados(req.usuario_id, req.coleccion_id)
    invalidar_cache_metricas()
    try:
        VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
        replicador_azure.sincronizar_inmediato(["certificados_modulos", "progreso_cursos"])
    except Exception:
        pass

    registrar_movimiento(
        u["correo"],
        "Certificados",
        "Subir_Certificado_Modulo_PDF",
        "EXITO",
        f"Colección '{mat['titulo']}' · Módulo {mod_num} · {nombre_archivo} ({pct}%)"
    )
    return {
        "status": "success",
        "certificado_id": cert_id,
        "modulo_numero": mod_num,
        "archivo_pdf_nombre": nombre_archivo,
        "estado_validacion": "Subido",
        "fecha_subida": ahora_str,
        "modulos_completados": mod_comp,
        "total_modulos": tot_mod,
        "porcentaje_avance": pct,
        "estado": estado,
        "mensaje": f"✓ Certificado PDF del Módulo {mod_num} cargado y sincronizado en Azure SQL ({pct}% de avance)."
    }


@router.get("/api/modulos/certificado/{cert_id}/descargar")
def descargar_certificado_modulo_pdf(cert_id: int, download: int = Query(default=0)):
    """Sirve el certificado PDF original almacenado en Azure SQL para vista inline o descarga directa por Aprendiz, Mentor y Administrador Institucional Legal."""
    row = db.execute_query(
        "SELECT id, archivo_pdf_nombre, archivo_pdf_data FROM certificados_modulos WHERE id = ?",
        (cert_id,),
        fetchone=True,
    )
    if not row or not row.get("archivo_pdf_data"):
        raise HTTPException(status_code=404, detail="Certificado PDF no encontrado.")

    raw_data = str(row["archivo_pdf_data"])
    b64_payload = raw_data.split(",", 1)[1] if "," in raw_data else raw_data
    try:
        pdf_bytes = base64.b64decode(b64_payload)
    except Exception:
        raise HTTPException(status_code=500, detail="Error decodificando el certificado PDF.")

    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", row.get("archivo_pdf_nombre") or f"certificado_{cert_id}.pdf")
    if not safe_name.lower().endswith(".pdf"):
        safe_name += ".pdf"

    disposicion = "attachment" if int(download or 0) == 1 else "inline"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'{disposicion}; filename="{safe_name}"',
            "Cache-Control": "no-cache, no-store, must-revalidate",
        },
    )


@router.post("/api/modulos/certificado/{cert_id}/validar")
def validar_certificado_modulo_pdf(cert_id: int, req: ValidarCertificadoModuloReq):
    """Permite al Mentor o Administrador marcar como Validado el certificado PDF de un módulo."""
    row = db.execute_query(
        "SELECT id, usuario_id, coleccion_id, modulo_numero, archivo_pdf_nombre FROM certificados_modulos WHERE id = ?",
        (cert_id,),
        fetchone=True,
    )
    if not row:
        raise HTTPException(status_code=404, detail="Certificado PDF no encontrado.")

    estado_nuevo = (req.estado_validacion or "Validado").strip()
    if estado_nuevo not in ("Validado", "Subido", "Pendiente"):
        estado_nuevo = "Validado"

    ahora_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    val_nom = (req.validador_nombre or "Mentor / Administrador").strip()
    db.execute_query(
        """UPDATE certificados_modulos
           SET estado_validacion = ?, validado_por_id = ?, validado_por_nombre = ?, fecha_validacion = ?
           WHERE id = ?""",
        (estado_nuevo, req.validador_id, val_nom, ahora_str, cert_id),
        commit=True,
    )

    mod_comp, tot_mod, pct, estado_curso = _recalcular_progreso_desde_certificados(row["usuario_id"], row["coleccion_id"])
    invalidar_cache_metricas()
    try:
        VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
        replicador_azure.sincronizar_inmediato(["certificados_modulos", "progreso_cursos"])
    except Exception:
        pass

    registrar_movimiento(
        val_nom,
        "Certificados",
        "Validar_Certificado_Modulo_PDF",
        "EXITO",
        f"Certificado #{cert_id} (Módulo {row['modulo_numero']}) marcado como {estado_nuevo}"
    )
    return {
        "status": "success",
        "certificado_id": cert_id,
        "estado_validacion": estado_nuevo,
        "validado_por_nombre": val_nom,
        "fecha_validacion": ahora_str,
        "modulos_completados": mod_comp,
        "total_modulos": tot_mod,
        "porcentaje_avance": pct,
        "estado_curso": estado_curso,
        "mensaje": f"✓ Certificado del Módulo {row['modulo_numero']} validado y guardado en Azure SQL."
    }

