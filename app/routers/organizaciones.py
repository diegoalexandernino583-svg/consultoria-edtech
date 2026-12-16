"""M?dulo de rutas REST: Organizaciones, Branding, Colecciones y Anal?tica."""
from fastapi import APIRouter, HTTPException, BackgroundTasks, UploadFile, File, Form, Query, Request
from fastapi.responses import FileResponse, StreamingResponse, Response, JSONResponse
from app.core import *

router = APIRouter(tags=["Organizaciones, Branding, Colecciones y Anal?tica"])


@router.get("/api/organizaciones/{org_id}/mentores")
def listar_mentores_organizacion(org_id: int):
    """Retorna la lista de mentores de una organización para asignación de grupos"""
    mentores = db.execute_query("""
        SELECT id, nombre, correo
        FROM usuarios
        WHERE organizacion_id = ? AND rol = 'Mentor'
        ORDER BY nombre ASC
    """, (org_id,), fetchall=True) or []
    return {"status": "success", "data": mentores}


@router.get("/api/organizaciones/{org_id}/colores")
def obtener_colores_organizacion(org_id: int):
    org = db.execute_query("SELECT id, nombre, color_primario, color_secundario, color_acento, color_personalizado FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Organización no encontrada.")
    return {"status": "success", "data": org}


@router.post("/api/organizaciones/{org_id}/colores")
def guardar_colores_organizacion(org_id: int, datos: ColorimetriaReq):
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Organización no encontrada.")
    db.execute_query("""
        UPDATE organizaciones
        SET color_primario = ?, color_secundario = ?, color_acento = ?, color_personalizado = ?
        WHERE id = ?
    """, (datos.color_primario, datos.color_secundario, datos.color_acento, 1 if datos.color_personalizado else 0, org_id), commit=True)
    registrar_audit_log_real(tenant_id=org_id, usuario_afectado=org["nombre"], accion="COLORIMETRIA_GUARDADA", detalles=f"Primario={datos.color_primario}", origen="ORGANIZACIONES", sincronizar=False)
    try:
        replicador_azure.sincronizar_inmediato(["organizaciones", "audit_logs"])
    except Exception:
        pass
    registrar_movimiento("Admin", "Organizaciones", "Colorimetria_Guardada", "EXITO", f"Colores asignados a {org['nombre']}: Primario={datos.color_primario}")
    return {"status": "success", "mensaje": f"Colores de '{org['nombre']}' aplicados y guardados exitosamente."}


@router.post("/api/organizaciones/{org_id}/colores/restablecer")
def restablecer_colores_organizacion(org_id: int):
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Organización no encontrada.")
    db.execute_query("""
        UPDATE organizaciones
        SET color_primario = '#0a192f', color_secundario = '#0f273f', color_acento = '#06b6d4', color_personalizado = 0
        WHERE id = ?
    """, (org_id,), commit=True)
    registrar_movimiento("Admin", "Organizaciones", "Colorimetria_Restablecida", "EXITO", f"Diseño predeterminado restablecido para {org['nombre']}")
    return {"status": "success", "mensaje": f"Diseño predeterminado restablecido para '{org['nombre']}'."}


@router.get("/api/organizaciones/{org_id}/temas")
def listar_temas_organizacion(org_id: int):
    """Retorna los temas personalizados guardados para una organización"""
    temas = db.execute_query("""
        SELECT id, organizacion_id, nombre_tema, color_primario, color_secundario, color_acento, fecha_creacion
        FROM temas_personalizados
        WHERE organizacion_id = ?
        ORDER BY id DESC
    """, (org_id,), fetchall=True) or []
    for t in temas:
        t["nombre"] = t.get("nombre_tema", "Tema")
    return {"status": "success", "total": len(temas), "data": temas}


@router.post("/api/organizaciones/{org_id}/temas")
def guardar_tema_personalizado(org_id: int, datos: GuardarTemaReq):
    """Guarda un nuevo tema personalizado para la organización sin límite de cantidad"""
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Organización no encontrada.")

    nombre_raw = datos.nombre_tema or datos.nombre or ""
    nombre_t = nombre_raw.strip() or f"Tema {datetime.now().strftime('%d/%m/%Y %H:%M')}"
    
    db.execute_query("""
        INSERT INTO temas_personalizados (organizacion_id, nombre_tema, color_primario, color_secundario, color_acento)
        VALUES (?, ?, ?, ?, ?)
    """, (org_id, nombre_t, datos.color_primario, datos.color_secundario, datos.color_acento), commit=True)

    # Aplicarlo automáticamente a la organización
    db.execute_query("""
        UPDATE organizaciones
        SET color_primario = ?, color_secundario = ?, color_acento = ?, color_personalizado = 1
        WHERE id = ?
    """, (datos.color_primario, datos.color_secundario, datos.color_acento, org_id), commit=True)

    registrar_movimiento("Admin", "Organizaciones", "Guardar_Tema_Personalizado", "EXITO", f"Tema '{nombre_t}' creado y activado en {org['nombre']}")
    return {"status": "success", "mensaje": f"Tema '{nombre_t}' guardado y activado exitosamente en '{org['nombre']}'."}


@router.post("/api/organizaciones/{org_id}/temas/{tema_id}/aplicar")
def aplicar_tema_guardado(org_id: int, tema_id: int):
    """Aplica un tema personalizado existente a la organización"""
    tema = db.execute_query("SELECT * FROM temas_personalizados WHERE id = ? AND organizacion_id = ?", (tema_id, org_id), fetchone=True)
    if not tema:
        raise HTTPException(status_code=404, detail="Tema no encontrado.")

    db.execute_query("""
        UPDATE organizaciones
        SET color_primario = ?, color_secundario = ?, color_acento = ?, color_personalizado = 1
        WHERE id = ?
    """, (tema["color_primario"], tema["color_secundario"], tema["color_acento"], org_id), commit=True)

    registrar_movimiento("Admin", "Organizaciones", "Aplicar_Tema", "EXITO", f"Tema #{tema_id} '{tema['nombre_tema']}' activado")
    return {"status": "success", "mensaje": f"Tema '{tema['nombre_tema']}' activado en la institución.", "tema": tema}


@router.delete("/api/organizaciones/{org_id}/temas/{tema_id}")
def eliminar_tema_guardado(org_id: int, tema_id: int):
    """Elimina un tema personalizado guardado"""
    db.execute_query("DELETE FROM temas_personalizados WHERE id = ? AND organizacion_id = ?", (tema_id, org_id), commit=True)
    return {"status": "success", "mensaje": "Tema eliminado de la colección de la organización."}


@router.get("/api/organizaciones/{org_id}/logo")
def obtener_logo_organizacion(org_id: int):
    """Retorna el logo actual de la organización"""
    org = db.execute_query("SELECT id, nombre, logo_url FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Organización no encontrada.")
    return {"status": "success", "logo_url": org.get("logo_url")}


@router.post("/api/organizaciones/{org_id}/logo")
def guardar_logo_organizacion(org_id: int, datos: SubirLogoOrgRequest):
    """Permite al administrador institucional subir o cambiar el logo corporativo/educativo"""
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Organización no encontrada.")
    
    logo_light = datos.logo_light_url or datos.logo_url
    logo_dark = datos.logo_dark_url
    db.execute_query(
        "UPDATE organizaciones SET logo_url = ?, logo_light_url = COALESCE(?, logo_light_url), logo_dark_url = COALESCE(?, logo_dark_url) WHERE id = ?",
        (logo_light or logo_dark, logo_light, logo_dark, org_id),
        commit=True
    )
    try:
        cache_metricas_invalidar()
        replicador_azure.sincronizar_inmediato(["organizaciones"])
    except Exception:
        pass
    registrar_movimiento("Admin", "Organizaciones", "Actualizar_Logo", "EXITO", f"Logo actualizado para {org['nombre']}")
    return {"status": "success", "mensaje": "Logo institucional actualizado exitosamente.", "logo_url": logo_light or logo_dark, "logo_light_url": logo_light, "logo_dark_url": logo_dark}


@router.delete("/api/organizaciones/{org_id}/logo")
def eliminar_logo_organizacion(org_id: int):
    """Permite restablecer el logo de la organización"""
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Organización no encontrada.")
    
    db.execute_query("UPDATE organizaciones SET logo_url = NULL, logo_light_url = NULL, logo_dark_url = NULL WHERE id = ?", (org_id,), commit=True)
    try:
        cache_metricas_invalidar()
        replicador_azure.sincronizar_inmediato(["organizaciones"])
    except Exception:
        pass
    registrar_movimiento("Admin", "Organizaciones", "Eliminar_Logo", "EXITO", f"Logo restablecido para {org['nombre']}")
    return {"status": "success", "mensaje": "Logo institucional restablecido exitosamente."}


@router.get("/api/organizaciones/{org_id}/colecciones-estado")
def obtener_colecciones_estado_organizacion(org_id: int):
    """Retorna las colecciones asignadas a una institución y las disponibles por asignar con métricas"""
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Organización no encontrada.")

    # Colecciones asignadas
    asignadas = db.execute_query("""
        SELECT m.id, m.titulo, m.tipo_material, m.enlace_url,
               COALESCE(m.total_modulos, 3) as total_modulos,
               m.rol_destino, MAX(am.fecha_asignacion) as fecha_asignacion,
               MAX(COALESCE(am.etiqueta_destino, 'Para Todos')) as etiqueta_destino,
               MAX(am.mensaje_superadmin) as mensaje_superadmin,
               COUNT(DISTINCT p.usuario_id) as total_estudiantes_cursando,
               ROUND(AVG(COALESCE(p.porcentaje_avance, 0)), 1) as avance_promedio
        FROM asignacion_material am
        JOIN material_capacitacion m ON am.material_id = m.id
        LEFT JOIN usuarios u ON u.organizacion_id = am.organizacion_id AND u.rol = 'Aprendiz'
        LEFT JOIN progreso_cursos p ON p.curso_id = m.id AND p.usuario_id = u.id
        WHERE am.organizacion_id = ?
        GROUP BY m.id, m.titulo, m.tipo_material, m.enlace_url, m.total_modulos, m.rol_destino
        ORDER BY MAX(am.fecha_asignacion) DESC
    """, (org_id,), fetchall=True) or []

    ids_asignados = [a["id"] for a in asignadas]
    placeholders = ",".join("?" for _ in ids_asignados) if ids_asignados else "0"

    # Colecciones disponibles en la plataforma aún no asignadas a esta institución
    if ids_asignados:
        disponibles = db.execute_query(f"""
            SELECT m.id, m.titulo, m.tipo_material, m.enlace_url,
                   COALESCE(m.total_modulos, 3) as total_modulos,
                   m.rol_destino, m.fecha_publicacion
            FROM material_capacitacion m
            WHERE m.id NOT IN ({placeholders})
            ORDER BY m.id DESC
        """, tuple(ids_asignados), fetchall=True) or []
    else:
        disponibles = db.execute_query("""
            SELECT m.id, m.titulo, m.tipo_material, m.enlace_url,
                   COALESCE(m.total_modulos, 3) as total_modulos,
                   m.rol_destino, m.fecha_publicacion
            FROM material_capacitacion m
            ORDER BY m.id DESC
        """, fetchall=True) or []

    return {
        "status": "success",
        "organizacion": org,
        "asignadas": asignadas,
        "disponibles": disponibles
    }


def _buscar_envio_previo_unificado(
    organizacion_id: int,
    material_id: Optional[int],
    titulo_mat: str = "",
    enlace_url: str = "",
    tipo_dest: str = "Institución",
    id_dest: Optional[int] = None,
) -> Optional[str]:
    """
    Consulta unificada en Azure SQL/SQLite sobre asignacion_material, historial_envios_colecciones
    y envios_colecciones (coincidiendo por material_id, título o enlace_url) y retorna la fecha/hora
    exacta del envío previo si ya existió.
    """
    mid = int(material_id or 0)
    tit = (titulo_mat or "").strip().lower()
    url = (enlace_url or "").strip().lower()

    if tipo_dest == "Institución":
        row_a = db.execute_query(
            """SELECT a.id, a.fecha_asignacion as fecha
               FROM asignacion_material a
               LEFT JOIN material_capacitacion m ON m.id = a.material_id
               WHERE a.organizacion_id = ?
                 AND (
                     (? > 0 AND a.material_id = ?)
                     OR (? != '' AND LOWER(TRIM(COALESCE(m.titulo, ''))) = ?)
                     OR (? != '' AND LOWER(TRIM(COALESCE(m.enlace_url, ''))) = ?)
                 )
                 AND (a.destinatario_tipo = 'Institución' OR a.destinatario_tipo IS NULL)
               ORDER BY a.id ASC LIMIT 1""",
            (organizacion_id, mid, mid, tit, tit, url, url),
            fetchone=True,
        )
        if row_a:
            return row_a.get("fecha") or "Fecha registrada previamente"

        for tabla_hist in ("envios_colecciones", "historial_envios_colecciones"):
            try:
                row_h = db.execute_query(
                    f"""SELECT id, fecha_envio as fecha
                        FROM {tabla_hist}
                        WHERE organizacion_id = ?
                          AND (
                              (? > 0 AND material_id = ?)
                              OR (? != '' AND LOWER(TRIM(COALESCE(titulo_coleccion, ''))) = ?)
                              OR (? != '' AND LOWER(TRIM(COALESCE(enlace_url, ''))) = ?)
                          )
                          AND (destinatario_tipo = 'Institución' OR destinatario_tipo IS NULL)
                        ORDER BY id ASC LIMIT 1""",
                    (organizacion_id, mid, mid, tit, tit, url, url),
                    fetchone=True,
                )
                if row_h:
                    return row_h.get("fecha") or "Fecha registrada previamente"
            except Exception:
                pass
        return None

    if id_dest:
        row_a = db.execute_query(
            """SELECT id, fecha_asignacion as fecha
               FROM asignacion_material
               WHERE material_id = ? AND organizacion_id = ? AND destinatario_tipo = ? AND destinatario_id = ?
               ORDER BY id ASC LIMIT 1""",
            (mid, organizacion_id, tipo_dest, id_dest),
            fetchone=True,
        )
        if row_a:
            return row_a.get("fecha") or "Fecha registrada previamente"
        for tabla_hist in ("envios_colecciones", "historial_envios_colecciones"):
            try:
                row_h = db.execute_query(
                    f"""SELECT id, fecha_envio as fecha
                        FROM {tabla_hist}
                        WHERE material_id = ? AND organizacion_id = ? AND destinatario_tipo = ? AND destinatario_id = ?
                        ORDER BY id ASC LIMIT 1""",
                    (mid, organizacion_id, tipo_dest, id_dest),
                    fetchone=True,
                )
                if row_h:
                    return row_h.get("fecha") or "Fecha registrada previamente"
            except Exception:
                pass
        return None

    row_a = db.execute_query(
        """SELECT id, fecha_asignacion as fecha
           FROM asignacion_material
           WHERE material_id = ? AND organizacion_id = ? AND destinatario_tipo = ? AND (destinatario_id IS NULL OR destinatario_id = 0)
           ORDER BY id ASC LIMIT 1""",
        (mid, organizacion_id, tipo_dest),
        fetchone=True,
    )
    if row_a:
        return row_a.get("fecha") or "Fecha registrada previamente"
    for tabla_hist in ("envios_colecciones", "historial_envios_colecciones"):
        try:
            row_h = db.execute_query(
                f"""SELECT id, fecha_envio as fecha
                    FROM {tabla_hist}
                    WHERE material_id = ? AND organizacion_id = ? AND destinatario_tipo = ? AND (destinatario_id IS NULL OR destinatario_id = 0)
                    ORDER BY id ASC LIMIT 1""",
                (mid, organizacion_id, tipo_dest),
                fetchone=True,
            )
            if row_h:
                return row_h.get("fecha") or "Fecha registrada previamente"
        except Exception:
            pass
    return None


@router.post("/api/organizaciones/{org_id}/asignar-coleccion/{material_id}")
def asignar_coleccion_rapida(org_id: int, material_id: int):
    """Asigna rápidamente una colección a una institución validando duplicados en historial unificado y sincronizando en Azure SQL"""
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    mat = db.execute_query("SELECT id, titulo, enlace_url, tipo_material, total_modulos FROM material_capacitacion WHERE id = ?", (material_id,), fetchone=True)
    org_nom = org["nombre"] if org else f"Org #{org_id}"
    mat_nom = mat["titulo"] if mat else f"Material #{material_id}"

    fecha_previa = _buscar_envio_previo_unificado(
        org_id,
        material_id,
        titulo_mat=mat.get("titulo") if mat else "",
        enlace_url=mat.get("enlace_url") if mat else "",
        tipo_dest="Institución",
        id_dest=None,
    )
    if fecha_previa:
        raise HTTPException(
            status_code=400,
            detail=f"⚠️ ¡Envío Bloqueado por Duplicado! La colección '{mat_nom}' ya fue enviada previamente a '{org_nom}' el {fecha_previa}."
        )

    ahora_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db.execute_query("""
        INSERT INTO asignacion_material (
            material_id, organizacion_id, destinatario_tipo, etiqueta_destino, fecha_asignacion,
            titulo_snapshot, enlace_url_snapshot, total_modulos_snapshot, tipo_material_snapshot
        )
        VALUES (?, ?, 'Institución', 'Para Todos', ?, ?, ?, ?, ?)
    """, (
        material_id, org_id, ahora_str,
        mat_nom,
        (mat.get("enlace_url") if mat else None),
        (mat.get("total_modulos") if mat else 3) or 3,
        (mat.get("tipo_material") if mat else "Colección Microsoft") or "Colección Microsoft",
    ), commit=True)

    for tabla_hist in ("historial_envios_colecciones", "envios_colecciones"):
        try:
            db.execute_query(
                f"""INSERT INTO {tabla_hist} (
                       material_id, titulo_coleccion, enlace_url, tipo_material, total_modulos,
                       organizacion_id, organizacion_nombre, destinatario_tipo, destinatario_id,
                       etiqueta_destino, mensaje_superadmin, remitente_rol, fecha_envio
                   ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Institución', 0, 'Para Todos', NULL, 'Super Administrador', ?)""",
                (
                    material_id,
                    mat_nom,
                    (mat.get("enlace_url") if mat else None),
                    (mat.get("tipo_material") if mat else "Colección Microsoft") or "Colección Microsoft",
                    (mat.get("total_modulos") if mat else 3) or 3,
                    org_id,
                    org_nom,
                    ahora_str,
                ),
                commit=True,
            )
        except Exception:
            pass

    try:
        replicador_azure.sincronizar_inmediato([
            "asignacion_material",
            "historial_envios_colecciones",
            "envios_colecciones",
        ])
    except Exception:
        pass

    registrar_movimiento("Admin", "Materiales", "Asignar_Coleccion", "EXITO", f"Colección '{mat_nom}' asignada a {org_nom}")
    return {"status": "success", "mensaje": f"Colección '{mat_nom}' asignada exitosamente a '{org_nom}'."}


@router.get("/api/metricas/exportar-excel")
def exportar_metricas_excel(organizacion_id: Optional[int] = None):
    """Genera y descarga directamente en memoria el informe analítico en Excel (.xlsx) con gráficas de mentores y aprendices"""
    try:
        now = datetime.now()
        org_prefix = f"org_{organizacion_id}_" if organizacion_id else "global_"
        nombre_archivo = f"informe_metricas_{org_prefix}{now.strftime('%Y_%m_%d_%H%M%S')}.xlsx"

        wb = construir_libro_excel_completo(organizacion_id=organizacion_id)
        buffer = io.BytesIO()
        wb.save(buffer)
        buffer.seek(0)

        registrar_movimiento("Admin", "Analitica", "Exportar_Excel_Metricas", "EXITO", f"Informe analítico '{nombre_archivo}' descargado")
        return StreamingResponse(
            buffer,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{nombre_archivo}"'}
        )
    except Exception as e:
        print(f">> Error exportando informe de métricas: {e}")
        raise HTTPException(status_code=500, detail=f"Error exportando métricas a Excel: {str(e)}")


@router.get("/api/organizaciones")
@router.get("/api/organizaciones/listar")
def listar_organizaciones():
    orgs = db.execute_query("""
        SELECT o.id, o.nombre, o.tipo_organizacion, o.dominio_permitido, o.licencias_asignadas,
               o.max_administradores, o.max_mentores, o.fecha_creacion, o.estado_activo,
               o.color_primario, o.color_secundario, o.color_acento, o.color_personalizado,
               o.logo_url, o.logo_light_url, o.logo_dark_url, o.porcentaje_avance_manual,
               (SELECT COUNT(*) FROM usuarios u WHERE u.organizacion_id = o.id) as total_usuarios,
               (SELECT COUNT(*) FROM usuarios u WHERE u.organizacion_id = o.id AND u.rol = 'Aprendiz') as total_estudiantes_reales,
               (SELECT COUNT(*) FROM usuarios u WHERE u.organizacion_id = o.id AND u.rol = 'Mentor') as total_mentores,
               (SELECT COUNT(*) FROM usuarios u WHERE u.organizacion_id = o.id AND u.rol = 'Administrador') as total_admins,
               (SELECT COUNT(DISTINCT a.material_id) FROM asignacion_material a WHERE a.organizacion_id = o.id) as total_colecciones,
               COALESCE((
                   SELECT ROUND(AVG(p.porcentaje_avance), 1)
                   FROM progreso_cursos p
                   JOIN usuarios u2 ON u2.id = p.usuario_id
                   WHERE u2.organizacion_id = o.id AND u2.rol = 'Aprendiz'
               ), 0.0) as promedio_avance_real
        FROM organizaciones o
        ORDER BY o.id ASC
    """, fetchall=True) or []
    for o in orgs:
        manual = o.get("porcentaje_avance_manual")
        real = float(o.get("promedio_avance_real") or 0.0)
        o["porcentaje_avance"] = round(float(manual), 1) if manual is not None else round(real, 1)
        o["es_avance_manual"] = manual is not None
    return {"status": "success", "data": orgs}


@router.post("/api/superadmin/organizaciones/crear")
def crear_organizacion(datos: CrearOrgRequest, request: Request):
    if datos.confirmacion_convenio_logos is False:
        raise HTTPException(
            status_code=400,
            detail="Es obligatorio confirmar la existencia del Convenio / Alianza de Cooperación y la autorización de uso recíproco de logos y marcas (Ley 1581 de 2012)."
        )
    dom_raw = (datos.dominio_permitido or "").strip().lower().replace("@", "")
    if not dom_raw or dom_raw in ["", "none", "null", "libre", "sin dominio"]:
        dom_final = "LIBRE"
    else:
        dom_final = dom_raw

    if dom_final != "LIBRE":
        existe = db.execute_query("SELECT id FROM organizaciones WHERE LOWER(dominio_permitido) = ?", (dom_final,), fetchone=True)
        if existe:
            raise HTTPException(status_code=400, detail=f"Ya existe una organización registrada con el dominio @{dom_final}.")

    nombre_limpio = datos.nombre.strip()
    logo_light = datos.logo_light_url or datos.logo_url
    logo_dark = datos.logo_dark_url
    logo_compat = logo_light or logo_dark
    org_id = db.execute_query("""
        INSERT INTO organizaciones (nombre, tipo_organizacion, dominio_permitido, licencias_asignadas, max_administradores, max_mentores, logo_url, logo_light_url, logo_dark_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (nombre_limpio, datos.tipo_organizacion, dom_final, datos.licencias_asignadas or 500, datos.max_administradores or 50, datos.max_mentores or 100, logo_compat, logo_light, logo_dark), return_id=True)

    ip_cliente = obtener_ip_cliente(request) if request else "127.0.0.1"
    correo_resp = (datos.correo_responsable or "alexander.nino.583@gmail.com").strip().lower()
    declaracion = (
        f"ACTA DE APROVISIONAMIENTO Y CONVENIO INSTITUCIONAL: Se certifica la existencia de Convenio / Alianza de Cooperación "
        f"con la entidad '{nombre_limpio}' ({datos.tipo_organizacion}), autorización expresa de uso recíproco de signos distintivos/logos "
        f"y sujeción a la Ley 1581 de 2012 y Decreto 1377 de 2013 (Institución como Responsable vs. Consultoría EdTech como Encargada)."
    )
    registrar_evento_boveda_legal(
        categoria="CONVENIO_INSTITUCIONAL",
        correo_responsable=correo_resp,
        rol_responsable="Super Administrador",
        direccion_ip=ip_cliente,
        organizacion_id=org_id,
        organizacion_nombre=nombre_limpio,
        tipo_organizacion=datos.tipo_organizacion,
        estado_convenio=datos.estado_convenio or "CONVENIO / ALIANZA VIGENTE",
        logo_url=datos.logo_url,
        nombre_archivo=None,
        cantidad_registros=int(datos.licencias_asignadas or 100),
        confirmacion_ley1581=True,
        confirmacion_menores_art7=True,
        confirmacion_convenio_logos=True,
        declaracion_legal=declaracion,
        detalles_dict={
            "dominio_permitido": dom_final,
            "licencias_asignadas": datos.licencias_asignadas or 100,
            "max_administradores": datos.max_administradores or 2,
            "max_mentores": datos.max_mentores or 15,
            "tiene_logo_institucional": bool(datos.logo_url)
        }
    )

    try:
        replicador_azure.sincronizar_inmediato(["organizaciones", "boveda_legal_registros"])
    except Exception:
        pass
    registrar_movimiento("SuperAdmin", "Organizaciones", "Crear_Organizacion", "EXITO", f"Org: {nombre_limpio} - Dominio: {dom_final}", organizacion_id=org_id, organizacion_nombre=nombre_limpio, usuario_rol="Super Administrador")
    return {"status": "success", "mensaje": f"Organización '{nombre_limpio}' creada y persistida en Azure SQL y Bóveda Legal con éxito.", "id": org_id, "dominio_permitido": dom_final}


@router.put("/api/superadmin/organizaciones/{org_id}")
def actualizar_organizacion(org_id: int, datos: ActualizarOrgRequest, request: Request):
    """Permite editar instituciones y ampliar o ajustar cupos de licencias, guardando Snapshot previo en la Bóveda Legal"""
    org = db.execute_query("SELECT * FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="La organización no existe.")

    ip_cliente = obtener_ip_cliente(request) if request else "127.0.0.1"
    crear_snapshot_boveda_legal(
        operacion_origen="ACTUALIZACION_ORGANIZACION",
        entidad_afectada="organizaciones",
        entidad_id=org_id,
        entidad_nombre=org["nombre"],
        correo_responsable="alexander.nino.583@gmail.com",
        direccion_ip=ip_cliente,
        datos_respaldo={"organizacion_previa": dict(org)}
    )
        
    dom_raw = (datos.dominio_permitido or "").strip().lower().replace("@", "")
    if not dom_raw or dom_raw in ["", "none", "null", "libre", "sin dominio"]:
        dom_final = "LIBRE"
    else:
        dom_final = dom_raw

    if dom_final != "LIBRE":
        colision = db.execute_query("SELECT id FROM organizaciones WHERE LOWER(dominio_permitido) = ? AND id != ?", (dom_final, org_id), fetchone=True)
        if colision:
            raise HTTPException(status_code=400, detail=f"El dominio @{dom_final} ya está asignado a otra organización.")

    set_logos = []
    params_logo = []
    if datos.logo_light_url == "__REMOVE__":
        set_logos.append("logo_light_url = NULL")
    elif datos.logo_light_url is not None:
        set_logos.append("logo_light_url = ?")
        params_logo.append(datos.logo_light_url)

    if datos.logo_dark_url == "__REMOVE__":
        set_logos.append("logo_dark_url = NULL")
    elif datos.logo_dark_url is not None:
        set_logos.append("logo_dark_url = ?")
        params_logo.append(datos.logo_dark_url)

    if datos.logo_url == "__REMOVE__":
        set_logos.append("logo_url = NULL")
        if datos.logo_light_url is None:
            set_logos.append("logo_light_url = NULL")
    elif datos.logo_url is not None:
        set_logos.append("logo_url = ?")
        params_logo.append(datos.logo_url)
    elif datos.logo_light_url is not None and datos.logo_light_url != "__REMOVE__":
        set_logos.append("logo_url = ?")
        params_logo.append(datos.logo_light_url)
    elif datos.logo_dark_url is not None and datos.logo_dark_url != "__REMOVE__":
        set_logos.append("logo_url = COALESCE(logo_url, ?)")
        params_logo.append(datos.logo_dark_url)

    actualizar_logo_sql = (", " + ", ".join(set_logos)) if set_logos else ""

    db.execute_query(f"""
        UPDATE organizaciones 
        SET nombre = ?, tipo_organizacion = ?, dominio_permitido = ?, licencias_asignadas = ?,
            max_administradores = ?, max_mentores = ? {actualizar_logo_sql}
        WHERE id = ?
    """, (datos.nombre.strip(), datos.tipo_organizacion, dom_final, datos.licencias_asignadas or 500,
          datos.max_administradores or 50, datos.max_mentores or 100, *params_logo, org_id), commit=True)
    try:
        cache_metricas_invalidar()
    except Exception:
        pass

    try:
        replicador_azure.sincronizar_inmediato(["organizaciones", "boveda_legal_snapshots"])
    except Exception:
        pass
          
    registrar_movimiento("SuperAdmin", "Organizaciones", "Modificar_Organizacion", "EXITO", f"Org #{org_id}: {datos.nombre} - Licencias: {datos.licencias_asignadas} - Dominio: {dom_final}", organizacion_id=org_id, organizacion_nombre=datos.nombre.strip(), usuario_rol="Super Administrador")
    return {"status": "success", "mensaje": f"Organización '{datos.nombre}' actualizada exitosamente en Azure SQL.", "dominio_permitido": dom_final}


@router.delete("/api/superadmin/organizaciones/{org_id}")
def eliminar_organizacion(org_id: int, request: Request):
    """Permite exclusivamente al SuperAdmin eliminar un nodo institucional, guardando copia de respaldo inmutable en Bóveda Legal y limpiando Azure SQL"""
    org = db.execute_query("SELECT * FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="La institución no existe.")

    usrs_org = db.execute_query("SELECT id, nombre, correo, rol, organizacion_id, mentor_id FROM usuarios WHERE organizacion_id = ? AND rol != 'Super Administrador'", (org_id,), fetchall=True) or []
    usr_ids = [u["id"] for u in usrs_org]
    progs_org = []
    if usr_ids:
        ph = ",".join("?" for _ in usr_ids)
        progs_org = db.execute_query(f"SELECT * FROM progreso_cursos WHERE usuario_id IN ({ph})", tuple(usr_ids), fetchall=True) or []
    asigs_org = db.execute_query("SELECT * FROM asignacion_material WHERE organizacion_id = ?", (org_id,), fetchall=True) or []

    ip_cliente = obtener_ip_cliente(request) if request else "127.0.0.1"
    crear_snapshot_boveda_legal(
        operacion_origen="ELIMINACION_INSTITUCION",
        entidad_afectada="organizaciones",
        entidad_id=org_id,
        entidad_nombre=org["nombre"],
        correo_responsable="alexander.nino.583@gmail.com",
        direccion_ip=ip_cliente,
        datos_respaldo={
            "organizacion": dict(org),
            "integrantes": [dict(u) for u in usrs_org],
            "progreso_cursos": [dict(p) for p in progs_org],
            "asignaciones_colecciones": [dict(a) for a in asigs_org]
        }
    )

    # Eliminar registros hijos antes de la organización para consistencia total en SQLite y Azure SQL
    for u_r in usrs_org:
        db.execute_query("DELETE FROM progreso_cursos WHERE usuario_id = ?", (u_r["id"],), commit=True)
        db.execute_query("DELETE FROM progreso_quizzes WHERE aprendiz_id = ?", (u_r["id"],), commit=True)
        db.execute_query("DELETE FROM registro_actividades_tiempo WHERE usuario_id = ?", (u_r["id"],), commit=True)
    db.execute_query("DELETE FROM quizzes_evaluaciones WHERE organizacion_id = ?", (org_id,), commit=True)
    db.execute_query("DELETE FROM historial_nuevos_integrantes WHERE organizacion_id = ?", (org_id,), commit=True)
    db.execute_query("DELETE FROM usuarios WHERE organizacion_id = ? AND rol != 'Super Administrador'", (org_id,), commit=True)
    db.execute_query("UPDATE usuarios SET organizacion_id = NULL WHERE organizacion_id = ?", (org_id,), commit=True)
    db.execute_query("DELETE FROM asignacion_material WHERE organizacion_id = ?", (org_id,), commit=True)
    db.execute_query("DELETE FROM temas_personalizados WHERE organizacion_id = ?", (org_id,), commit=True)
    db.execute_query("DELETE FROM organizaciones WHERE id = ?", (org_id,), commit=True)
    try:
        replicador_azure.sincronizar_inmediato([
            "progreso_cursos",
            "progreso_quizzes",
            "registro_actividades_tiempo",
            "quizzes_evaluaciones",
            "historial_nuevos_integrantes",
            "asignacion_material",
            "usuarios",
            "organizaciones",
            "boveda_legal_snapshots"
        ])
    except Exception:
        pass

    registrar_movimiento("SuperAdmin", "Organizaciones", "Eliminar_Organizacion", "EXITO", f"Institución eliminada: {org['nombre']} (ID {org_id}) con respaldo en Bóveda Legal", organizacion_id=org_id, organizacion_nombre=org["nombre"], usuario_rol="Super Administrador")
    return {"status": "success", "mensaje": f"Institución '{org['nombre']}' eliminada permanentemente de Azure SQL (respaldo conservado en Bóveda Legal)."}


@router.get("/api/admin/convenio/{organizacion_id}")
def obtener_datos_convenio_admin(organizacion_id: int):
    """Retorna los datos completos de la organización/convenio (Colegio o Empresa) con sus mentores y aprendices"""
    org = db.execute_query("""
        SELECT id, nombre, tipo_organizacion, dominio_permitido, licencias_asignadas,
               max_administradores, max_mentores, estado_activo,
               color_primario, color_secundario, color_acento, color_personalizado,
               logo_url, logo_light_url, logo_dark_url
        FROM organizaciones
        WHERE id = ?
    """, (organizacion_id,), fetchone=True)
    if not org:
        org = db.execute_query("""
            SELECT id, nombre, tipo_organizacion, dominio_permitido, licencias_asignadas,
                   max_administradores, max_mentores, estado_activo,
                   color_primario, color_secundario, color_acento, color_personalizado,
                   logo_url, logo_light_url, logo_dark_url
            FROM organizaciones
            ORDER BY id ASC LIMIT 1
        """, fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="La organización en convenio no fue encontrada.")

    org_id_real = org["id"]

    # 1. Mentores de esta organización
    mentores = db.execute_query("""
        SELECT u.id, u.nombre, u.correo, u.rol, u.foto_perfil
        FROM usuarios u
        WHERE u.organizacion_id = ? AND u.rol = 'Mentor'
        ORDER BY u.nombre ASC
    """, (org_id_real,), fetchall=True) or []

    # 2. Conteo de aprendices por mentor
    aprendices_count_raw = db.execute_query("""
        SELECT mentor_id, COUNT(*) as conteo
        FROM usuarios
        WHERE organizacion_id = ? AND rol = 'Aprendiz' AND mentor_id IS NOT NULL
        GROUP BY mentor_id
    """, (org_id_real,), fetchall=True) or []
    aprendices_por_mentor = {r["mentor_id"]: r["conteo"] for r in aprendices_count_raw}

    for m in mentores:
        m["total_aprendices"] = aprendices_por_mentor.get(m["id"], 0)

    # 3. Aprendices de esta organización con métricas y tutores
    aprendices = db.execute_query("""
        SELECT u.id, u.nombre, u.correo, u.rol, u.mentor_id, u.foto_perfil,
               m.nombre as mentor_nombre, m.correo as mentor_correo, m.foto_perfil as mentor_foto_perfil,
               COALESCE(AVG(p.porcentaje_avance), 0) as promedio_avance,
               COALESCE(SUM(p.tiempo_dedicado_minutos), 0) as total_minutos,
               COUNT(p.id) as total_cursos,
               SUM(CASE WHEN p.porcentaje_avance >= 60 THEN 1 ELSE 0 END) as cursos_aprobados
        FROM usuarios u
        LEFT JOIN usuarios m ON u.mentor_id = m.id
        LEFT JOIN progreso_cursos p ON u.id = p.usuario_id
        WHERE u.organizacion_id = ? AND u.rol = 'Aprendiz'
        GROUP BY u.id, u.nombre, u.correo, u.rol, u.mentor_id, u.foto_perfil, m.nombre, m.correo, m.foto_perfil
        ORDER BY u.nombre ASC
    """, (org_id_real,), fetchall=True) or []

    for a in aprendices:
        a["promedio_avance"] = round(float(a["promedio_avance"]), 1)
        a["total_minutos"] = int(a["total_minutos"] or 0)
        a["total_cursos"] = int(a["total_cursos"] or 0)
        a["cursos_aprobados"] = int(a["cursos_aprobados"] or 0)

    # 4. Administradores de la entidad
    admins = db.execute_query("""
        SELECT id, nombre, correo, rol, foto_perfil
        FROM usuarios
        WHERE organizacion_id = ? AND rol = 'Administrador'
        ORDER BY nombre ASC
    """, (org_id_real,), fetchall=True) or []

    # Totales y KPIs
    total_estudiantes = len(aprendices)
    total_mentores = len(mentores)
    total_usuarios = total_estudiantes + total_mentores + len(admins)
    promedio_gral = round(sum(a["promedio_avance"] for a in aprendices) / total_estudiantes, 1) if total_estudiantes > 0 else 0.0
    total_minutos_gral = sum(a["total_minutos"] for a in aprendices)
    cursos_completados_gral = sum(a["cursos_aprobados"] for a in aprendices)

    colecciones_recibidas = db.execute_query("""
        SELECT m.id,
               COALESCE(MAX(a.titulo_snapshot), m.titulo) as titulo,
               COALESCE(MAX(a.tipo_material_snapshot), m.tipo_material) as tipo_material,
               COALESCE(MAX(a.enlace_url_snapshot), m.enlace_url) as enlace_url,
               COALESCE(MAX(a.total_modulos_snapshot), m.total_modulos, 3) as total_modulos,
               MAX(a.fecha_asignacion) as fecha_asignacion,
               MAX(a.mensaje_superadmin) as mensaje_superadmin,
               MAX(COALESCE(a.etiqueta_destino, 'Para Todos')) as etiqueta_destino,
               GROUP_CONCAT(DISTINCT COALESCE(a.destinatario_tipo, 'Institución')) as destinos_actuales
        FROM asignacion_material a
        JOIN material_capacitacion m ON m.id = a.material_id
        WHERE a.organizacion_id = ?
        GROUP BY m.id, m.titulo, m.tipo_material, m.enlace_url, m.total_modulos
        ORDER BY MAX(a.id) DESC
    """, (org_id_real,), fetchall=True) or []

    return {
        "status": "success",
        "organizacion": org,
        "kpis": {
            "total_estudiantes": total_estudiantes,
            "total_mentores": total_mentores,
            "total_usuarios": total_usuarios,
            "licencias_asignadas": org["licencias_asignadas"],
            "licencias_disponibles": max(0, org["licencias_asignadas"] - total_usuarios),
            "porcentaje_ocupacion": round((total_usuarios / org["licencias_asignadas"]) * 100, 1) if org["licencias_asignadas"] > 0 else 0,
            "promedio_general": promedio_gral,
            "total_minutos": total_minutos_gral,
            "cursos_completados": cursos_completados_gral
        },
        "mentores": mentores,
        "aprendices": aprendices,
        "administradores": admins,
        "colecciones_recibidas": colecciones_recibidas
    }


@router.get("/api/metricas/graficas-progreso")
def obtener_metricas_graficas(organizacion_id: Optional[int] = None):
    """Consolida métricas estructuradas de los aprendices para renderizar gráficas interactivas con Chart.js"""
    base_where = "WHERE u.rol = 'Aprendiz'"
    params = []
    if organizacion_id:
        base_where += " AND u.organizacion_id = ?"
        params.append(organizacion_id)
        
    query_aprendices = f"""
        SELECT u.id, u.nombre, u.correo, o.nombre as organizacion_nombre,
               COALESCE(AVG(p.porcentaje_avance), 0) as promedio_avance,
               COALESCE((SELECT COUNT(*) FROM certificados_modulos cm WHERE cm.usuario_id = u.id), 0) as certificados_subidos,
               COALESCE((SELECT AVG(pq.calificacion) FROM progreso_quizzes pq WHERE pq.aprendiz_id = u.id), 0) as promedio_quizzes,
               COALESCE((SELECT SUM(COALESCE(rat.duracion_minutos, 0)) FROM registro_actividad_tiempo rat WHERE rat.usuario_id = u.id), SUM(p.tiempo_dedicado_minutos), 0) as total_minutos,
               COUNT(p.id) as cursos_iniciados
        FROM usuarios u
        LEFT JOIN organizaciones o ON u.organizacion_id = o.id
        LEFT JOIN progreso_cursos p ON p.usuario_id = u.id
        {base_where}
        GROUP BY u.id, u.nombre, u.correo, o.nombre
        ORDER BY promedio_avance DESC
    """
    aprendices = db.execute_query(query_aprendices, tuple(params), fetchall=True) or []
    
    completados = 0   # >= 90%
    avanzados = 0     # 60% - 89%
    en_progreso = 0   # 25% - 59%
    iniciales = 0     # < 25%
    
    for a in aprendices:
        pct = float(a.get("promedio_avance") or 0.0)
        if pct >= 90:
            completados += 1
        elif pct >= 60:
            avanzados += 1
        elif pct >= 25:
            en_progreso += 1
        else:
            iniciales += 1
            
    cursos_stats = db.execute_query("""
        SELECT m.id, m.titulo,
               COALESCE(AVG(p.porcentaje_avance), 0) as promedio_curso,
               COUNT(p.id) as estudiantes_activos
        FROM material_capacitacion m
        LEFT JOIN progreso_cursos p ON p.curso_id = m.id
        WHERE (m.rol_destino != 'Mentor' OR m.rol_destino IS NULL)
        GROUP BY m.id, m.titulo
        ORDER BY estudiantes_activos DESC, promedio_curso DESC
    """, fetchall=True) or []
    cursos_stats = cursos_stats[:6]
    
    return {
        "status": "success",
        "distribucion": {
            "completados": completados,
            "avanzados": avanzados,
            "en_progreso": en_progreso,
            "iniciales": iniciales
        },
        "cursos_estadisticas": cursos_stats,
        "top_aprendices": aprendices[:5],
        "total_aprendices": len(aprendices)
    }


@router.post("/api/organizaciones/{organizacion_id}/auto-repartir")
def auto_repartir_aprendices(organizacion_id: int, repartir_todos: bool = False):
    mentores = db.execute_query("SELECT id, nombre FROM usuarios WHERE organizacion_id = ? AND rol = 'Mentor'", (organizacion_id,), fetchall=True)
    if not mentores:
        raise HTTPException(status_code=400, detail="No hay mentores registrados en esta organización.")
        
    if repartir_todos:
        db.execute_query("UPDATE usuarios SET mentor_id = NULL WHERE organizacion_id = ? AND rol = 'Aprendiz'", (organizacion_id,), commit=True)

    aprendices = db.execute_query("SELECT id, nombre FROM usuarios WHERE organizacion_id = ? AND rol = 'Aprendiz' AND mentor_id IS NULL ORDER BY nombre ASC", (organizacion_id,), fetchall=True)
    if not aprendices:
        return {"status": "success", "mensaje": "Todos los aprendices de la organización ya tienen un mentor asignado."}
        
    mentor_ids = [m["id"] for m in mentores]
    for idx, apr in enumerate(aprendices):
        m_id = mentor_ids[idx % len(mentor_ids)]
        db.execute_query("UPDATE usuarios SET mentor_id = ? WHERE id = ?", (m_id, apr["id"]), commit=True)
        
    tipo = "Balanceo Total" if repartir_todos else "Reparto de Pendientes"
    registrar_audit_log_real(tenant_id=organizacion_id, usuario_afectado="Sistema", accion="AUTO_REPARTIR_APRENDICES", detalles=f"{len(aprendices)} aprendices repartidos ({tipo})", origen="ORGANIZACIONES", sincronizar=False)
    try:
        replicador_azure.sincronizar_inmediato(["usuarios", "audit_logs"])
    except Exception:
        pass
    registrar_movimiento("SuperAdmin", "Grupos", f"Reparto_Automatico_{tipo}", "EXITO", f"{len(aprendices)} aprendices asignados entre {len(mentor_ids)} mentores")
    return {"status": "success", "mensaje": f"{len(aprendices)} aprendices fueron repartidos equitativamente entre {len(mentor_ids)} mentores ({tipo})."}


@router.get("/api/admin/convenio/{organizacion_id}/mentores-rendimiento")
def obtener_mentores_rendimiento_admin(organizacion_id: int):
    """Retorna el listado exclusivo de mentores con su avance real desde certificados_modulos, progreso_quizzes y registro_actividad_tiempo."""
    org = db.execute_query("SELECT id, nombre, dominio_permitido FROM organizaciones WHERE id = ?", (organizacion_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Institución / Convenio no encontrado.")

    mentores = db.execute_query("""
        SELECT u.id, u.nombre, u.correo, u.foto_perfil,
               COALESCE(u.minutos_dedicados_totales, 0) as minutos_totales
        FROM usuarios u
        WHERE u.organizacion_id = ? AND u.rol = 'Mentor'
        ORDER BY u.id ASC
    """, (organizacion_id,), fetchall=True) or []

    cursos_docentes = db.execute_query("""
        SELECT id, titulo, tipo_material, COALESCE(total_modulos, 3) as total_modulos, enlace_url
        FROM material_capacitacion
        WHERE rol_destino = 'Mentor'
        ORDER BY id ASC
    """, fetchall=True) or []

    resultado = []
    total_formacion_acumulada = 0
    total_horas_docentes = 0

    for m in mentores:
        m_id = m["id"]
        cant_aprendices = db.execute_query("SELECT COUNT(*) as c FROM usuarios WHERE mentor_id = ? AND rol = 'Aprendiz'", (m_id,), fetchone=True)
        aprendices_count = cant_aprendices["c"] if cant_aprendices else 0

        progs = db.execute_query("""
            SELECT p.curso_id, p.porcentaje_avance, p.modulos_completados, p.tiempo_dedicado_minutos, p.estado,
                   m.titulo, m.total_modulos
            FROM progreso_cursos p
            JOIN material_capacitacion m ON p.curso_id = m.id
            WHERE p.usuario_id = ? AND m.rol_destino = 'Mentor'
        """, (m_id,), fetchall=True) or []

        cursos_detalle = []
        for cd in cursos_docentes:
            prog_match = next((p for p in progs if p["curso_id"] == cd["id"]), None)
            if prog_match:
                cursos_detalle.append({
                    "curso_id": cd["id"],
                    "titulo": cd["titulo"],
                    "total_modulos": cd.get("total_modulos", 3),
                    "modulos_completados": prog_match.get("modulos_completados", 0),
                    "porcentaje_avance": round(float(prog_match.get("porcentaje_avance", 0)), 1),
                    "tiempo_minutos": int(prog_match.get("tiempo_dedicado_minutos", 0)),
                    "estado": prog_match.get("estado", "No Iniciado")
                })
            else:
                cursos_detalle.append({
                    "curso_id": cd["id"],
                    "titulo": cd["titulo"],
                    "total_modulos": cd.get("total_modulos", 3),
                    "modulos_completados": 0,
                    "porcentaje_avance": 0.0,
                    "tiempo_minutos": 0,
                    "estado": "No Iniciado"
                })

        total_cd = len(cursos_detalle)
        prom_formacion = round(sum(c["porcentaje_avance"] for c in cursos_detalle) / total_cd, 1) if total_cd > 0 else 0.0
        row_rat_m = db.execute_query(
            "SELECT COALESCE(SUM(duracion_minutos), 0) as mins FROM registro_actividad_tiempo WHERE usuario_id = ?",
            (m_id,),
            fetchone=True,
        )
        minutos_formacion = int(round(max(
            float((row_rat_m or {}).get("mins") or 0),
            float(m.get("minutos_totales") or 0),
            float(sum(c["tiempo_minutos"] for c in cursos_detalle))
        )))
        horas_formacion = round(minutos_formacion / 60, 1)
        cursos_completados = sum(1 for c in cursos_detalle if c["porcentaje_avance"] >= 80)

        if prom_formacion >= 80:
            rendimiento = "🏆 Destacado"
            badge_color = "emerald"
        elif prom_formacion >= 40:
            rendimiento = "⚡ En Progreso"
            badge_color = "amber"
        else:
            rendimiento = "🌱 Inicial"
            badge_color = "slate"

        total_formacion_acumulada += prom_formacion
        total_horas_docentes += horas_formacion

        resultado.append({
            "id": m_id,
            "nombre": m["nombre"],
            "correo": m["correo"],
            "foto_perfil": m.get("foto_perfil"),
            "aprendices_a_cargo": aprendices_count,
            "promedio_formacion_pct": prom_formacion,
            "cursos_completados": cursos_completados,
            "total_cursos_docentes": total_cd,
            "minutos_formacion": minutos_formacion,
            "horas_formacion": horas_formacion,
            "rendimiento": rendimiento,
            "badge_color": badge_color,
            "cursos_detalle": cursos_detalle
        })

    cant_mentores = len(resultado)
    prom_general_equipo = round(total_formacion_acumulada / cant_mentores, 1) if cant_mentores > 0 else 0.0

    return {
        "status": "success",
        "organizacion_nombre": org["nombre"],
        "total_mentores": cant_mentores,
        "promedio_formacion_equipo": prom_general_equipo,
        "total_horas_docentes": round(total_horas_docentes, 1),
        "mentores_destacados": sum(1 for r in resultado if r["rendimiento"] == "🏆 Destacado"),
        "data": resultado
    }


@router.get("/api/admin/convenio/{organizacion_id}/reporte-excel-mentores")
def descargar_reporte_excel_mentores_admin(organizacion_id: int):
    """Genera y descarga informe oficial en Excel (.xlsx) de la formación docente y rendimiento de mentores"""
    try:
        org = db.execute_query("SELECT id, nombre, dominio_permitido FROM organizaciones WHERE id = ?", (organizacion_id,), fetchone=True)
        if not org:
            raise HTTPException(status_code=404, detail="Institución no encontrada.")

        now = datetime.now()
        wb = openpyxl.Workbook()

        fill_navy = PatternFill(start_color="0A192F", end_color="0A192F", fill_type="solid")
        fill_sub = PatternFill(start_color="0F273F", end_color="0F273F", fill_type="solid")
        fill_kpi = PatternFill(start_color="F1F5F9", end_color="F1F5F9", fill_type="solid")

        font_title = Font(name="Segoe UI", size=14, bold=True, color="FFFFFF")
        font_sub = Font(name="Segoe UI", size=9, italic=True, color="FFFFFF")
        font_header = Font(name="Segoe UI", size=10, bold=True, color="FFFFFF")
        font_kpi_num = Font(name="Segoe UI", size=16, bold=True, color="0A192F")
        font_bold = Font(name="Segoe UI", size=9, bold=True)
        font_normal = Font(name="Segoe UI", size=9)

        border_thin = Border(
            left=Side(style='thin', color='CBD5E1'),
            right=Side(style='thin', color='CBD5E1'),
            top=Side(style='thin', color='CBD5E1'),
            bottom=Side(style='thin', color='CBD5E1')
        )

        datos_resp = obtener_mentores_rendimiento_admin(organizacion_id)
        mentores_data = datos_resp.get("data", [])

        # -------------------------------------------------------------
        # HOJA 1: RESUMEN FORMACIÓN DOCENTE
        # -------------------------------------------------------------
        ws_res = wb.active
        ws_res.title = "Resumen Formación Docente"
        ws_res.views.sheetView[0].showGridLines = True

        ws_res.merge_cells("A1:G1")
        t1 = ws_res["A1"]
        t1.value = "CENTRO DE MANDO EDTECH · REPORTE DE CAPACITACIÓN Y DESEMPEÑO DOCENTE"
        t1.font = font_title
        t1.fill = fill_navy
        t1.alignment = Alignment(horizontal="center", vertical="center")
        ws_res.row_dimensions[1].height = 36

        ws_res.merge_cells("A2:G2")
        sub1 = ws_res["A2"]
        sub1.value = f"Institución: {org['nombre']} · Dominio: {org.get('dominio_permitido', '')} · {now.strftime('%d/%m/%Y a las %H:%M:%S')}"
        sub1.font = font_sub
        sub1.fill = fill_sub
        sub1.alignment = Alignment(horizontal="center", vertical="center")
        ws_res.row_dimensions[2].height = 20

        kpis = [
            ("Total Mentores", str(datos_resp["total_mentores"]), "A4", "B5"),
            ("Promedio Formación Pedagógica", f"{datos_resp['promedio_formacion_equipo']}%", "C4", "D5"),
            ("Horas de Capacitación Acumuladas", f"{datos_resp['total_horas_docentes']} hrs", "E4", "F5"),
            ("Mentores con Desempeño Destacado", str(datos_resp["mentores_destacados"]), "A7", "B8"),
        ]
        for titulo, valor, top_left, bot_right in kpis:
            ws_res.merge_cells(f"{top_left}:{bot_right}")
            cell = ws_res[top_left]
            cell.value = f"{titulo}\n{valor}"
            cell.font = font_kpi_num
            cell.fill = fill_kpi
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            for row in ws_res[f"{top_left}:{bot_right}"]:
                for c in row:
                    c.border = border_thin

        ws_res.row_dimensions[4].height = 28
        ws_res.row_dimensions[5].height = 28
        ws_res.row_dimensions[7].height = 28
        ws_res.row_dimensions[8].height = 28

        # -------------------------------------------------------------
        # HOJA 2: DESEMPEÑO Y TABLA DE MENTORES (CON BAR CHART)
        # -------------------------------------------------------------
        ws_men = wb.create_sheet(title="Desempeño de Mentores")
        ws_men.views.sheetView[0].showGridLines = True
        ws_men.row_dimensions[1].height = 24

        headers_men = ["Puesto", "Mentor Tutor", "Correo Institucional", "Estudiantes a Cargo", "Avance Formación %", "Cursos Completados", "Horas Capacitación", "Nivel de Desempeño"]
        for c_i, h in enumerate(headers_men, start=1):
            cell = ws_men.cell(row=1, column=c_i, value=h)
            cell.font = font_header
            cell.fill = fill_navy
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = border_thin

        mentores_data.sort(key=lambda x: x["promedio_formacion_pct"], reverse=True)

        for r_i, m_item in enumerate(mentores_data, start=2):
            ws_men.cell(row=r_i, column=1, value=r_i - 1).alignment = Alignment(horizontal="center")
            ws_men.cell(row=r_i, column=2, value=m_item["nombre"]).font = font_bold
            ws_men.cell(row=r_i, column=3, value=m_item["correo"])
            ws_men.cell(row=r_i, column=4, value=m_item["aprendices_a_cargo"]).alignment = Alignment(horizontal="center")
            ws_men.cell(row=r_i, column=5, value=m_item["promedio_formacion_pct"]).alignment = Alignment(horizontal="center")
            ws_men.cell(row=r_i, column=6, value=f"{m_item['cursos_completados']} de {m_item['total_cursos_docentes']}").alignment = Alignment(horizontal="center")
            ws_men.cell(row=r_i, column=7, value=m_item["horas_formacion"]).alignment = Alignment(horizontal="center")
            ws_men.cell(row=r_i, column=8, value=m_item["rendimiento"]).alignment = Alignment(horizontal="center")
            for c in range(1, 9):
                ws_men.cell(row=r_i, column=c).border = border_thin
                if c != 2:
                    ws_men.cell(row=r_i, column=c).font = font_normal

        if len(mentores_data) > 0:
            chart_m = BarChart()
            chart_m.type = "col"
            chart_m.style = 11
            chart_m.title = "Avance en Formación Docente por Mentor (%)"
            chart_m.y_axis.title = "Porcentaje (%)"
            chart_m.x_axis.title = "Mentores"
            chart_m.width = 16
            chart_m.height = 10

            data_ref = Reference(ws_men, min_col=5, min_row=1, max_row=len(mentores_data) + 1)
            cats_ref = Reference(ws_men, min_col=2, min_row=2, max_row=len(mentores_data) + 1)
            chart_m.add_data(data_ref, titles_from_data=True)
            chart_m.set_categories(cats_ref)
            ws_men.add_chart(chart_m, "J3")

        # -------------------------------------------------------------
        # HOJA 3: DETALLE CURSOS PEDAGÓGICOS
        # -------------------------------------------------------------
        ws_det = wb.create_sheet(title="Detalle Cursos Pedagógicos")
        ws_det.views.sheetView[0].showGridLines = True
        ws_det.row_dimensions[1].height = 24

        headers_det = ["Mentor Tutor", "Correo", "Curso de Capacitación Docente", "Módulos Completados", "Avance %", "Tiempo (min)", "Estado"]
        for c_i, h in enumerate(headers_det, start=1):
            cell = ws_det.cell(row=1, column=c_i, value=h)
            cell.font = font_header
            cell.fill = fill_sub
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = border_thin

        fila_det = 2
        for m_item in mentores_data:
            for c_det in m_item.get("cursos_detalle", []):
                ws_det.cell(row=fila_det, column=1, value=m_item["nombre"]).font = font_bold
                ws_det.cell(row=fila_det, column=2, value=m_item["correo"])
                ws_det.cell(row=fila_det, column=3, value=c_det["titulo"])
                ws_det.cell(row=fila_det, column=4, value=f"{c_det['modulos_completados']} de {c_det['total_modulos']}").alignment = Alignment(horizontal="center")
                ws_det.cell(row=fila_det, column=5, value=c_det["porcentaje_avance"]).alignment = Alignment(horizontal="center")
                ws_det.cell(row=fila_det, column=6, value=c_det["tiempo_minutos"]).alignment = Alignment(horizontal="center")
                ws_det.cell(row=fila_det, column=7, value=c_det["estado"]).alignment = Alignment(horizontal="center")

                for c in range(1, 8):
                    ws_det.cell(row=fila_det, column=c).border = border_thin
                    if c != 1:
                        ws_det.cell(row=fila_det, column=c).font = font_normal
                fila_det += 1

        for ws in wb.worksheets:
            for col in ws.columns:
                max_len = 0
                col_letter = get_column_letter(col[0].column)
                for cell in col:
                    if cell.value:
                        val_str = str(cell.value)
                        if len(val_str) > max_len and len(val_str) < 60:
                            max_len = len(val_str)
                ws.column_dimensions[col_letter].width = max(max_len + 3, 12)

        nombre_archivo = f"reporte_formacion_mentores_org_{organizacion_id}_{now.strftime('%Y_%m_%d_%H%M%S')}.xlsx"
        buffer = io.BytesIO()
        wb.save(buffer)
        buffer.seek(0)

        registrar_movimiento("Admin", "Docencia", "Exportar_Excel_Mentores", "EXITO", f"Reporte de mentores '{nombre_archivo}' con gráficas descargado")
        return StreamingResponse(
            buffer,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{nombre_archivo}"'}
        )
    except Exception as e:
        print(f">> Error exportando reporte de mentores: {e}")
        raise HTTPException(status_code=500, detail=f"Error generando reporte de mentores: {str(e)}")


@router.get("/api/organizaciones/{org_id}/integrantes-por-rol")
def listar_integrantes_por_rol(org_id: int):
    """Devuelve los integrantes locales de una organización agrupados por rol (excluyendo Super Administrador y Bodega Legal)"""
    admins = db.execute_query(
        """SELECT id, nombre, correo, rol FROM usuarios
           WHERE organizacion_id = ?
             AND rol = 'Administrador'
             AND LOWER(TRIM(COALESCE(correo, ''))) NOT IN ('alexander.nino.583@gmail.com', 'alexander.niño.583@gmail.com', 'alexander.nino.583@hgmail.com', 'alexander.niño.583@hgmail.com', 'diego.alexander.nino.583@hotmail.com', 'diegoalexander.nino.583@hotmail.com')
           ORDER BY nombre ASC""",
        (org_id,), fetchall=True
    ) or []
    mentores = db.execute_query(
        "SELECT id, nombre, correo, rol FROM usuarios WHERE organizacion_id = ? AND rol = 'Mentor' ORDER BY nombre ASC",
        (org_id,), fetchall=True
    ) or []
    aprendices = db.execute_query(
        "SELECT id, nombre, correo, rol, mentor_id FROM usuarios WHERE organizacion_id = ? AND rol = 'Aprendiz' ORDER BY nombre ASC",
        (org_id,), fetchall=True
    ) or []
    return {
        "status": "success",
        "administradores": admins,
        "mentores": mentores,
        "aprendices": aprendices
    }


@router.post("/api/superadmin/colecciones/enviar-a-organizacion")
def enviar_coleccion_a_organizacion(datos: EnviarColeccionOrgReq):
    """Asigna y envía una colección con etiqueta de rol ('Para Mentores', 'Para Aprendices', 'Para Todos'), mensaje adjunto y bloqueo de duplicados con fecha exacta"""
    mat = db.execute_query("SELECT id, titulo, tipo_material, total_modulos, enlace_url, rol_destino FROM material_capacitacion WHERE id = ?", (datos.material_id,), fetchone=True)
    if not mat:
        raise HTTPException(status_code=404, detail="La colección o material no existe en el catálogo.")

    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (datos.organizacion_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="La institución u organización destino no fue encontrada.")

    nivel = (datos.destinatario_tipo or "Institución").strip()
    dest_id = None
    if datos.destinatario_id is not None and str(datos.destinatario_id).strip() not in ("", "0", "todos", "null", "None"):
        try:
            dest_id = int(datos.destinatario_id)
        except Exception:
            dest_id = None

    etiqueta_destino = (datos.etiqueta_destino or "").strip()
    if not etiqueta_destino:
        if nivel == "Mentores" or mat.get("rol_destino") == "Mentor":
            etiqueta_destino = "Para Mentores"
        elif nivel == "Aprendices" or mat.get("rol_destino") == "Aprendiz":
            etiqueta_destino = "Para Aprendices"
        else:
            etiqueta_destino = "Para Todos"

    mensaje_superadmin = (datos.mensaje_superadmin or "").strip() or None
    ahora_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    titulo_mat = (mat.get("titulo") or "").strip()
    url_mat = (mat.get("enlace_url") or "").strip()
    mod_mat = int(mat.get("total_modulos") or 3)
    tipo_mat = (mat.get("tipo_material") or "Colección Microsoft").strip()

    def _buscar_envio_previo(tipo_dest: str, id_dest: Optional[int] = None):
        """Busca en asignacion_material, historial_envios_colecciones y envios_colecciones si la colección ya fue enviada antes y devuelve la fecha/hora exacta"""
        return _buscar_envio_previo_unificado(
            organizacion_id=datos.organizacion_id,
            material_id=datos.material_id,
            titulo_mat=titulo_mat,
            enlace_url=url_mat,
            tipo_dest=tipo_dest,
            id_dest=id_dest,
        )

    # CASO 1: ENVIAR A LA INSTITUCIÓN (ADMINISTRADORES)
    if nivel == "Institución":
        fecha_previa = _buscar_envio_previo("Institución", None)
        if fecha_previa:
            raise HTTPException(
                status_code=400,
                detail=f"⚠️ ¡Envío Bloqueado por Duplicado! La colección '{mat['titulo']}' ya fue enviada previamente a la institución '{org['nombre']}' en la fecha exacta: {fecha_previa}."
            )
        db.execute_query(
            """INSERT INTO asignacion_material (
                   material_id, organizacion_id, destinatario_tipo, destinatario_id,
                   etiqueta_destino, mensaje_superadmin, asignado_por_id, asignado_por_rol, fecha_asignacion,
                   titulo_snapshot, enlace_url_snapshot, total_modulos_snapshot, tipo_material_snapshot
               ) VALUES (?, ?, 'Institución', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (datos.material_id, datos.organizacion_id, etiqueta_destino, mensaje_superadmin, datos.remitente_id, datos.remitente_rol, ahora_str, titulo_mat, url_mat, mod_mat, tipo_mat),
            commit=True
        )
        mensaje_resp = f"✓ Colección '{mat['titulo']}' enviada con éxito a {org['nombre']} [Etiqueta: {etiqueta_destino}]."

    # CASO 2: ENVIAR A MENTORES
    elif nivel == "Mentores":
        if dest_id:
            mentor = db.execute_query("SELECT id, nombre FROM usuarios WHERE id = ? AND rol = 'Mentor'", (dest_id,), fetchone=True)
            if not mentor:
                raise HTTPException(status_code=404, detail="El mentor seleccionado no fue encontrado.")
            fecha_previa = _buscar_envio_previo("Mentores", dest_id)
            if fecha_previa:
                raise HTTPException(
                    status_code=400,
                    detail=f"⚠️ ¡Envío Bloqueado por Duplicado! La colección '{mat['titulo']}' ya fue enviada al mentor '{mentor['nombre']}' en la fecha exacta: {fecha_previa}."
                )
            db.execute_query(
                """INSERT INTO asignacion_material (
                       material_id, organizacion_id, destinatario_tipo, destinatario_id,
                       etiqueta_destino, mensaje_superadmin, asignado_por_id, asignado_por_rol, fecha_asignacion,
                       titulo_snapshot, enlace_url_snapshot, total_modulos_snapshot, tipo_material_snapshot
                   ) VALUES (?, ?, 'Mentores', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (datos.material_id, datos.organizacion_id, dest_id, etiqueta_destino, mensaje_superadmin, datos.remitente_id, datos.remitente_rol, ahora_str, titulo_mat, url_mat, mod_mat, tipo_mat),
                commit=True
            )
            existe_p = db.execute_query("SELECT id FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?", (dest_id, datos.material_id), fetchone=True)
            if not existe_p:
                db.execute_query(
                    "INSERT INTO progreso_cursos (usuario_id, curso_id, modulos_completados, porcentaje_avance, tiempo_dedicado_minutos, estado, fecha_actualizacion) VALUES (?, ?, 0, 0.0, 0, 'No Iniciado', ?)",
                    (dest_id, datos.material_id, ahora_str),
                    commit=True
                )
            mensaje_resp = f"✓ Colección '{mat['titulo']}' enviada con éxito al mentor {mentor['nombre']} [Etiqueta: {etiqueta_destino}]."
        else:
            fecha_previa = _buscar_envio_previo("Mentores", None)
            if fecha_previa:
                raise HTTPException(
                    status_code=400,
                    detail=f"⚠️ ¡Envío Bloqueado por Duplicado! La colección '{mat['titulo']}' ya fue enviada a todos los mentores de '{org['nombre']}' en la fecha exacta: {fecha_previa}."
                )
            db.execute_query(
                """INSERT INTO asignacion_material (
                       material_id, organizacion_id, destinatario_tipo, destinatario_id,
                       etiqueta_destino, mensaje_superadmin, asignado_por_id, asignado_por_rol, fecha_asignacion,
                       titulo_snapshot, enlace_url_snapshot, total_modulos_snapshot, tipo_material_snapshot
                   ) VALUES (?, ?, 'Mentores', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (datos.material_id, datos.organizacion_id, etiqueta_destino, mensaje_superadmin, datos.remitente_id, datos.remitente_rol, ahora_str, titulo_mat, url_mat, mod_mat, tipo_mat),
                commit=True
            )
            mentores = db.execute_query("SELECT id FROM usuarios WHERE organizacion_id = ? AND rol = 'Mentor'", (datos.organizacion_id,), fetchall=True) or []
            for m in mentores:
                existe_p = db.execute_query("SELECT id FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?", (m["id"], datos.material_id), fetchone=True)
                if not existe_p:
                    db.execute_query(
                        "INSERT INTO progreso_cursos (usuario_id, curso_id, modulos_completados, porcentaje_avance, tiempo_dedicado_minutos, estado, fecha_actualizacion) VALUES (?, ?, 0, 0.0, 0, 'No Iniciado', ?)",
                        (m["id"], datos.material_id, ahora_str),
                        commit=True
                    )
            mensaje_resp = f"✓ Colección '{mat['titulo']}' enviada con éxito a los {len(mentores)} mentores de {org['nombre']} [Etiqueta: {etiqueta_destino}]."

    # CASO 3: ENVIAR A TODOS (MENTORES Y APRENDICES)
    elif nivel == "Todos":
        fecha_previa = _buscar_envio_previo("Todos", None)
        if fecha_previa:
            raise HTTPException(
                status_code=400,
                detail=f"⚠️ ¡Envío Bloqueado por Duplicado! La colección '{mat['titulo']}' ya fue distribuida a Mentores y Aprendices de '{org['nombre']}' en la fecha exacta: {fecha_previa}."
            )
        db.execute_query(
            """INSERT INTO asignacion_material (
                   material_id, organizacion_id, destinatario_tipo, destinatario_id,
                   etiqueta_destino, mensaje_superadmin, asignado_por_id, asignado_por_rol, fecha_asignacion,
                   titulo_snapshot, enlace_url_snapshot, total_modulos_snapshot, tipo_material_snapshot
               ) VALUES (?, ?, 'Todos', NULL, 'Para Todos', ?, ?, ?, ?, ?, ?, ?, ?)""",
            (datos.material_id, datos.organizacion_id, mensaje_superadmin, datos.remitente_id, datos.remitente_rol, ahora_str, titulo_mat, url_mat, mod_mat, tipo_mat),
            commit=True
        )
        integrantes = db.execute_query(
            "SELECT id FROM usuarios WHERE organizacion_id = ? AND rol IN ('Mentor', 'Aprendiz')",
            (datos.organizacion_id,),
            fetchall=True
        ) or []
        for usr in integrantes:
            existe_p = db.execute_query("SELECT id FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?", (usr["id"], datos.material_id), fetchone=True)
            if not existe_p:
                db.execute_query(
                    "INSERT INTO progreso_cursos (usuario_id, curso_id, modulos_completados, porcentaje_avance, tiempo_dedicado_minutos, estado, fecha_actualizacion) VALUES (?, ?, 0, 0.0, 0, 'No Iniciado', ?)",
                    (usr["id"], datos.material_id, ahora_str),
                    commit=True
                )
        mensaje_resp = f"✓ Colección '{mat['titulo']}' distribuida con éxito a los {len(integrantes)} mentores y aprendices de {org['nombre']}."

    # CASO 4: ENVIAR A APRENDICES (ESTUDIANTES)
    else:
        if dest_id:
            apr = db.execute_query("SELECT id, nombre FROM usuarios WHERE id = ? AND rol = 'Aprendiz'", (dest_id,), fetchone=True)
            if not apr:
                raise HTTPException(status_code=404, detail="El aprendiz seleccionado no fue encontrado.")
            fecha_previa = _buscar_envio_previo("Aprendices", dest_id)
            if fecha_previa:
                raise HTTPException(
                    status_code=400,
                    detail=f"⚠️ ¡Envío Bloqueado por Duplicado! La colección '{mat['titulo']}' ya fue asignada al estudiante '{apr['nombre']}' en la fecha exacta: {fecha_previa}."
                )
            db.execute_query(
                """INSERT INTO asignacion_material (
                       material_id, organizacion_id, destinatario_tipo, destinatario_id,
                       etiqueta_destino, mensaje_superadmin, asignado_por_id, asignado_por_rol, fecha_asignacion,
                       titulo_snapshot, enlace_url_snapshot, total_modulos_snapshot, tipo_material_snapshot
                   ) VALUES (?, ?, 'Aprendices', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (datos.material_id, datos.organizacion_id, dest_id, etiqueta_destino, mensaje_superadmin, datos.remitente_id, datos.remitente_rol, ahora_str, titulo_mat, url_mat, mod_mat, tipo_mat),
                commit=True
            )
            existe_p = db.execute_query("SELECT id FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?", (dest_id, datos.material_id), fetchone=True)
            if not existe_p:
                db.execute_query(
                    "INSERT INTO progreso_cursos (usuario_id, curso_id, modulos_completados, porcentaje_avance, tiempo_dedicado_minutos, estado, fecha_actualizacion) VALUES (?, ?, 0, 0.0, 0, 'No Iniciado', ?)",
                    (dest_id, datos.material_id, ahora_str),
                    commit=True
                )
            mensaje_resp = f"✓ Colección '{mat['titulo']}' enviada y matriculada con éxito al estudiante {apr['nombre']} [Etiqueta: {etiqueta_destino}]."
        else:
            fecha_previa = _buscar_envio_previo("Aprendices", None)
            if fecha_previa:
                raise HTTPException(
                    status_code=400,
                    detail=f"⚠️ ¡Envío Bloqueado por Duplicado! La colección '{mat['titulo']}' ya fue enviada a todos los aprendices de '{org['nombre']}' en la fecha exacta: {fecha_previa}."
                )
            db.execute_query(
                """INSERT INTO asignacion_material (
                       material_id, organizacion_id, destinatario_tipo, destinatario_id,
                       etiqueta_destino, mensaje_superadmin, asignado_por_id, asignado_por_rol, fecha_asignacion,
                       titulo_snapshot, enlace_url_snapshot, total_modulos_snapshot, tipo_material_snapshot
                   ) VALUES (?, ?, 'Aprendices', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (datos.material_id, datos.organizacion_id, etiqueta_destino, mensaje_superadmin, datos.remitente_id, datos.remitente_rol, ahora_str, titulo_mat, url_mat, mod_mat, tipo_mat),
                commit=True
            )
            aprendices = db.execute_query("SELECT id FROM usuarios WHERE organizacion_id = ? AND rol = 'Aprendiz'", (datos.organizacion_id,), fetchall=True) or []
            for ap in aprendices:
                existe_p = db.execute_query("SELECT id FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?", (ap["id"], datos.material_id), fetchone=True)
                if not existe_p:
                    db.execute_query(
                        "INSERT INTO progreso_cursos (usuario_id, curso_id, modulos_completados, porcentaje_avance, tiempo_dedicado_minutos, estado, fecha_actualizacion) VALUES (?, ?, 0, 0.0, 0, 'No Iniciado', ?)",
                        (ap["id"], datos.material_id, ahora_str),
                        commit=True
                    )
            mensaje_resp = f"✓ Colección '{mat['titulo']}' enviada y matriculada con éxito a los {len(aprendices)} aprendices de {org['nombre']} [Etiqueta: {etiqueta_destino}]."

    # Guardar registro permanente en historial_envios_colecciones y envios_colecciones para que la prevención de duplicados y fecha exacta persistan incluso tras limpiar el catálogo global
    try:
        db.execute_query(
            """INSERT INTO historial_envios_colecciones (
                   material_id, titulo_coleccion, enlace_url, tipo_material, total_modulos,
                   organizacion_id, organizacion_nombre, destinatario_tipo, destinatario_id,
                   etiqueta_destino, mensaje_superadmin, remitente_rol, fecha_envio
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                datos.material_id,
                mat.get("titulo"),
                mat.get("enlace_url"),
                mat.get("tipo_material") or "Colección Microsoft",
                mat.get("total_modulos") or 3,
                datos.organizacion_id,
                org.get("nombre"),
                nivel,
                dest_id or 0,
                etiqueta_destino,
                mensaje_superadmin,
                datos.remitente_rol or "Super Administrador",
                ahora_str
            ),
            commit=True
        )
        db.execute_query(
            """INSERT INTO envios_colecciones (
                   material_id, titulo_coleccion, enlace_url, tipo_material, total_modulos,
                   organizacion_id, organizacion_nombre, destinatario_tipo, destinatario_id,
                   etiqueta_destino, mensaje_superadmin, remitente_rol, fecha_envio
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                datos.material_id,
                mat.get("titulo"),
                mat.get("enlace_url"),
                mat.get("tipo_material") or "Colección Microsoft",
                mat.get("total_modulos") or 3,
                datos.organizacion_id,
                org.get("nombre"),
                nivel,
                dest_id or 0,
                etiqueta_destino,
                mensaje_superadmin,
                datos.remitente_rol or "Super Administrador",
                ahora_str
            ),
            commit=True
        )
    except Exception as e_hist:
        print(f">> [HISTORIAL-ENVIOS] Aviso guardando historial: {e_hist}", flush=True)

    try:
        VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
        replicador_azure.sincronizar_inmediato([
            "asignacion_material",
            "historial_envios_colecciones",
            "envios_colecciones",
            "progreso_cursos"
        ])
    except Exception:
        pass

    registrar_movimiento(
        datos.remitente_rol or "Administración", "Colecciones", "Enviar_Coleccion_Org", "EXITO",
        f"Colección '{mat['titulo']}' enviada a {org['nombre']} [Nivel: {nivel}, Etiqueta: {etiqueta_destino}, Fecha: {ahora_str}]"
    )

    return {
        "status": "success",
        "mensaje": mensaje_resp,
        "material_id": datos.material_id,
        "organizacion_id": datos.organizacion_id,
        "destinatario_tipo": nivel,
        "destinatario_id": dest_id,
        "etiqueta_destino": etiqueta_destino,
        "mensaje_superadmin": mensaje_superadmin,
        "fecha_envio": ahora_str
    }


@router.get("/api/superadmin/colecciones/asignaciones-todas")
def listar_todas_las_asignaciones_colecciones():
    """Retorna un mapeo completo de asignaciones existentes e historial de envíos (con fechas exactas, etiquetas y mensajes) para validación anti-duplicados en frontend"""
    filas = db.execute_query("""
        SELECT a.id, a.material_id, a.organizacion_id, a.fecha_asignacion,
               COALESCE(a.destinatario_tipo, 'Institución') as destinatario_tipo,
               a.destinatario_id,
               COALESCE(a.etiqueta_destino, 'Para Todos') as etiqueta_destino,
               a.mensaje_superadmin,
               COALESCE(m.titulo, 'Colección #' || a.material_id) as material_titulo,
               m.enlace_url as enlace_url,
               COALESCE(m.total_modulos, 3) as total_modulos,
               COALESCE(o.nombre, 'Acceso Global') as organizacion_nombre
        FROM asignacion_material a
        LEFT JOIN material_capacitacion m ON m.id = a.material_id
        LEFT JOIN organizaciones o ON o.id = a.organizacion_id
        ORDER BY a.id DESC
    """, fetchall=True) or []

    # Unir envíos persistentes de envios_colecciones e historial_envios_colecciones (con fechas exactas)
    claves_vistas = {
        (r.get("material_id"), r.get("organizacion_id"), r.get("destinatario_tipo") or "Institución", r.get("destinatario_id") or 0)
        for r in filas
    }
    for tabla_hist in ("envios_colecciones", "historial_envios_colecciones"):
        try:
            hist = db.execute_query(f"""
                SELECT id, material_id, organizacion_id, fecha_envio as fecha_asignacion,
                       COALESCE(destinatario_tipo, 'Institución') as destinatario_tipo,
                       destinatario_id,
                       COALESCE(etiqueta_destino, 'Para Todos') as etiqueta_destino,
                       mensaje_superadmin,
                       titulo_coleccion as material_titulo,
                       enlace_url as enlace_url,
                       COALESCE(total_modulos, 3) as total_modulos,
                       COALESCE(organizacion_nombre, 'Institución') as organizacion_nombre
                FROM {tabla_hist}
                ORDER BY id DESC
            """, fetchall=True) or []
            for h in hist:
                k = (h.get("material_id"), h.get("organizacion_id"), h.get("destinatario_tipo") or "Institución", h.get("destinatario_id") or 0)
                if k not in claves_vistas:
                    claves_vistas.add(k)
                    filas.append(h)
        except Exception:
            pass

    return {"status": "success", "data": filas}


@router.delete("/api/superadmin/colecciones/desvincular-organizacion/{material_id}/{organizacion_id}")
def desvincular_coleccion_organizacion(material_id: int, organizacion_id: int):
    """Permite al SuperAdmin revocar una colección asignada a una organización"""
    filas_del = db.execute_query(
        "SELECT id FROM asignacion_material WHERE material_id = ? AND organizacion_id = ?",
        (material_id, organizacion_id),
        fetchall=True
    ) or []
    db.execute_query(
        "DELETE FROM asignacion_material WHERE material_id = ? AND organizacion_id = ?",
        (material_id, organizacion_id),
        commit=True
    )
    for fd in filas_del:
        try:
            replicador_azure.registrar_borrado("asignacion_material", fd["id"])
        except Exception:
            pass
    registrar_audit_log_real(tenant_id=organizacion_id, usuario_afectado="SuperAdmin", accion="DESVINCULAR_COLECCION", detalles=f"Colección ID {material_id} revocada", origen="COLECCIONES", sincronizar=False)
    try:
        replicador_azure.sincronizar_inmediato(["asignacion_material", "audit_logs"])
    except Exception:
        pass
    invalidar_cache_metricas()
    registrar_movimiento("SuperAdmin", "Colecciones", "Desvincular_Coleccion", "EXITO", f"Colección ID {material_id} desvinculada de Org ID {organizacion_id}")
    return {"status": "success", "mensaje": "Colección desvinculada de la organización exitosamente."}


def _construir_comparativa_instituciones():
    """Construye la comparativa real de instituciones desde certificados_modulos, progreso_quizzes, progreso_cursos y registro_actividad_tiempo."""
    cached = cache_metricas_obtener("comparativa_instituciones")
    if cached is not None:
        return cached

    orgs_all = db.execute_query("""
        SELECT id, nombre, tipo_organizacion, dominio_permitido, licencias_asignadas,
               color_primario, color_acento, logo_url, logo_light_url, logo_dark_url
        FROM organizaciones
        ORDER BY id ASC
    """, fetchall=True) or []

    # 1. Conteos por institución y rol en 1 sola consulta agregada
    conteos_rol = db.execute_query("""
        SELECT organizacion_id, rol, COUNT(*) as c
        FROM usuarios
        WHERE organizacion_id IS NOT NULL
        GROUP BY organizacion_id, rol
    """, fetchall=True) or []
    mapa_roles: Dict[int, Dict[str, int]] = {}
    for r in conteos_rol:
        oid = r.get("organizacion_id")
        if oid is None:
            continue
        bucket = mapa_roles.setdefault(oid, {"Administrador": 0, "Mentor": 0, "Aprendiz": 0})
        rol_u = str(r.get("rol") or "").strip()
        if rol_u in bucket:
            bucket[rol_u] += int(r.get("c") or 0)

    # 2. Colecciones y módulos asignados por institución (respetando total_modulos_snapshot)
    cols_agg = db.execute_query("""
        SELECT t.organizacion_id, COUNT(*) as total_cols, COALESCE(SUM(t.total_modulos), 0) as sum_mods
        FROM (
            SELECT a.organizacion_id, a.material_id,
                   COALESCE(MAX(a.total_modulos_snapshot), m.total_modulos, 3) as total_modulos
            FROM asignacion_material a
            JOIN material_capacitacion m ON m.id = a.material_id
            WHERE a.organizacion_id IS NOT NULL
            GROUP BY a.organizacion_id, a.material_id, m.total_modulos
        ) t
        GROUP BY t.organizacion_id
    """, fetchall=True) or []
    mapa_cols = {c["organizacion_id"]: (int(c["total_cols"] or 0), int(c["sum_mods"] or 0)) for c in cols_agg}

    # 3. Progreso académico real agregado por institución (progreso_cursos + certificados_modulos + progreso_quizzes + registro_actividad_tiempo)
    progs_agg = db.execute_query("""
        SELECT u.organizacion_id,
               COALESCE(SUM(COALESCE(p.modulos_completados, 0)), 0) as mods_comp,
               COALESCE(SUM(COALESCE(p.tiempo_dedicado_minutos, 0)), 0) as mins_tot,
               COALESCE(AVG(CAST(COALESCE(p.porcentaje_avance, 0) AS REAL)), 0.0) as prom_real
        FROM progreso_cursos p
        JOIN usuarios u ON u.id = p.usuario_id
        WHERE u.rol = 'Aprendiz' AND u.organizacion_id IS NOT NULL
        GROUP BY u.organizacion_id
    """, fetchall=True) or []
    mapa_progs = {p["organizacion_id"]: p for p in progs_agg}

    certs_agg = db.execute_query("""
        SELECT u.organizacion_id, COUNT(*) as total_certs
        FROM certificados_modulos cm
        JOIN usuarios u ON u.id = cm.usuario_id
        WHERE u.organizacion_id IS NOT NULL
        GROUP BY u.organizacion_id
    """, fetchall=True) or []
    mapa_certs = {r["organizacion_id"]: int(r.get("total_certs") or 0) for r in certs_agg}

    quizzes_agg = db.execute_query("""
        SELECT u.organizacion_id,
               COALESCE(AVG(CAST(COALESCE(pq.calificacion, 0) AS REAL)), 0.0) as prom_qz,
               COUNT(pq.id) as total_qz
        FROM progreso_quizzes pq
        JOIN usuarios u ON u.id = pq.aprendiz_id
        WHERE u.organizacion_id IS NOT NULL
        GROUP BY u.organizacion_id
    """, fetchall=True) or []
    mapa_quizzes = {r["organizacion_id"]: r for r in quizzes_agg}

    tiempo_agg = db.execute_query("""
        SELECT COALESCE(rat.organizacion_id, u.organizacion_id) as org_id,
               COALESCE(SUM(COALESCE(rat.duracion_minutos, 0)), 0) as mins_sesion
        FROM registro_actividad_tiempo rat
        LEFT JOIN usuarios u ON u.id = rat.usuario_id
        WHERE COALESCE(rat.organizacion_id, u.organizacion_id) IS NOT NULL
        GROUP BY COALESCE(rat.organizacion_id, u.organizacion_id)
    """, fetchall=True) or []
    mapa_tiempo = {r["org_id"]: float(r.get("mins_sesion") or 0.0) for r in tiempo_agg}

    comparativa = []
    for o in orgs_all:
        oid = o["id"]
        rc = mapa_roles.get(oid, {"Administrador": 0, "Mentor": 0, "Aprendiz": 0})
        c_admin = rc["Administrador"]
        c_men = rc["Mentor"]
        c_apr = rc["Aprendiz"]
        total_cols, sum_mods_col = mapa_cols.get(oid, (0, 0))
        pg = mapa_progs.get(oid, {})
        qz = mapa_quizzes.get(oid, {})
        certs_org = mapa_certs.get(oid, 0)
        mods_comp = max(int(pg.get("mods_comp") or 0), certs_org)
        mins_tot = max(float(pg.get("mins_tot") or 0.0), mapa_tiempo.get(oid, 0.0))
        mods_asig = c_apr * sum_mods_col
        prom_por_mods = round(min(100.0, (mods_comp / max(1, mods_asig)) * 100.0), 1) if mods_asig > 0 else 0.0
        prom_real = round(max(float(pg.get("prom_real") or 0.0), prom_por_mods), 1)

        comparativa.append({
            "id": oid,
            "nombre": o["nombre"],
            "tipo_organizacion": o.get("tipo_organizacion") or "Institución",
            "dominio_permitido": o.get("dominio_permitido") or "LIBRE",
            "licencias_asignadas": int(o.get("licencias_asignadas") or 100),
            "logo_url": o.get("logo_url") or "",
            "logo_light_url": o.get("logo_light_url") or o.get("logo_url") or "",
            "logo_dark_url": o.get("logo_dark_url") or "",
            "color_primario": o.get("color_primario") or "#0a192f",
            "color_acento": o.get("color_acento") or "#06b6d4",
            "total_administradores": c_admin,
            "total_mentores": c_men,
            "total_aprendices": c_apr,
            "total_integrantes": c_admin + c_men + c_apr,
            "total_colecciones": total_cols,
            "certificados_modulos": certs_org,
            "promedio_quizzes": round(float(qz.get("prom_qz") or 0.0), 1),
            "total_quizzes_resueltos": int(qz.get("total_qz") or 0),
            "modulos_completados": mods_comp,
            "modulos_asignados": mods_asig,
            "horas_estudio": round(mins_tot / 60.0, 1),
            "promedio_real": prom_real,
            "porcentaje_avance_manual": None,
            "porcentaje_avance": prom_real,
            "es_manual": False
        })

    cache_metricas_guardar("comparativa_instituciones", comparativa, ttl=30.0)
    return comparativa


@router.get("/api/superadmin/analitica-global")
@router.get("/api/superadmin/organizaciones/{org_id}/analitica-colecciones")
def obtener_analitica_colecciones_organizacion(
    org_id: int = 0,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=25, ge=5, le=100),
    search: str = Query(default="")
):
    """Analítica ultra-rápida (<200ms con miles de usuarios) usando agregaciones SQL, caché TTL 30s y paginación estricta de 25 en 25."""
    search_clean = (search or "").strip().lower()
    cache_key = f"analitica:{org_id}:{page}:{limit}:{search_clean}"
    cached_resp = cache_metricas_obtener(cache_key)
    if cached_resp is not None:
        return cached_resp

    comparativa = _construir_comparativa_instituciones()

    if org_id == 0:
        org_info = {
            "id": 0,
            "nombre": "Vista Consolidada Global (Todas las Instituciones)",
            "tipo_organizacion": "Consolidado Multi-Institucional",
            "dominio_permitido": "GLOBAL",
            "logo_url": "",
            "color_primario": "#0a192f",
            "licencias_asignadas": sum(item["licencias_asignadas"] for item in comparativa),
            "porcentaje_avance_manual": None,
            "es_avance_manual": False
        }
        total_admins = sum(item["total_administradores"] for item in comparativa)
        total_mentores = sum(item["total_mentores"] for item in comparativa)
        total_aprendices = sum(item["total_aprendices"] for item in comparativa)
        modulos_completados_tot = sum(item["modulos_completados"] for item in comparativa)
        modulos_posibles_tot = max(sum(item["modulos_asignados"] for item in comparativa), modulos_completados_tot)
        horas_totales = round(sum(item["horas_estudio"] for item in comparativa), 1)
        prom_general = round(sum(item["porcentaje_avance"] for item in comparativa) / len(comparativa), 1) if comparativa else 0.0

        colecciones_raw = db.execute_query("""
            SELECT m.id, m.titulo, m.tipo_material, m.enlace_url, m.rol_destino,
                   COALESCE(m.total_modulos, 3) as total_modulos,
                   MAX(a.fecha_asignacion) as fecha_asignacion,
                   MAX(COALESCE(a.etiqueta_destino, 'Para Todos')) as etiqueta_destino,
                   MAX(a.mensaje_superadmin) as mensaje_superadmin
            FROM material_capacitacion m
            JOIN asignacion_material a ON m.id = a.material_id
            GROUP BY m.id, m.titulo, m.tipo_material, m.enlace_url, m.rol_destino, m.total_modulos
            ORDER BY m.id DESC
        """, fetchall=True) or []

        col_agg_rows = db.execute_query("""
            SELECT p.curso_id,
                   COUNT(DISTINCT p.usuario_id) as con_registro,
                   COALESCE(AVG(CAST(COALESCE(p.porcentaje_avance, 0) AS REAL)), 0.0) as prom_pct,
                   SUM(CASE WHEN COALESCE(p.porcentaje_avance, 0) >= 100 THEN 1 ELSE 0 END) as completados,
                   SUM(CASE WHEN COALESCE(p.porcentaje_avance, 0) > 0 AND COALESCE(p.porcentaje_avance, 0) < 100 THEN 1 ELSE 0 END) as en_progreso,
                   COALESCE(SUM(COALESCE(p.tiempo_dedicado_minutos, 0)), 0) as mins_col
            FROM progreso_cursos p
            JOIN usuarios u ON u.id = p.usuario_id
            WHERE u.rol = 'Aprendiz' AND u.organizacion_id IS NOT NULL
            GROUP BY p.curso_id
        """, fetchall=True) or []

        where_est = "WHERE u.rol = 'Aprendiz' AND u.organizacion_id IS NOT NULL"
        params_est: list = []
    else:
        org = db.execute_query("""
            SELECT id, nombre, tipo_organizacion, dominio_permitido, licencias_asignadas,
                   porcentaje_avance_manual, logo_url, color_primario, color_acento
            FROM organizaciones
            WHERE id = ?
        """, (org_id,), fetchone=True)
        if not org:
            raise HTTPException(status_code=404, detail="Organización no encontrada.")
        org_info = dict(org)
        org_info["es_avance_manual"] = org_info.get("porcentaje_avance_manual") is not None

        comp_org = next((c for c in comparativa if c["id"] == org_id), None)
        total_admins = comp_org["total_administradores"] if comp_org else 0
        total_mentores = comp_org["total_mentores"] if comp_org else 0
        total_aprendices = comp_org["total_aprendices"] if comp_org else 0
        modulos_completados_tot = comp_org["modulos_completados"] if comp_org else 0
        modulos_posibles_tot = max(comp_org["modulos_asignados"] if comp_org else 0, modulos_completados_tot)
        horas_totales = comp_org["horas_estudio"] if comp_org else 0.0
        prom_general = comp_org["porcentaje_avance"] if comp_org else 0.0

        colecciones_raw = db.execute_query("""
            SELECT m.id,
                   COALESCE(MAX(a.titulo_snapshot), m.titulo) as titulo,
                   COALESCE(MAX(a.tipo_material_snapshot), m.tipo_material) as tipo_material,
                   COALESCE(MAX(a.enlace_url_snapshot), m.enlace_url) as enlace_url,
                   m.rol_destino,
                   COALESCE(MAX(a.total_modulos_snapshot), m.total_modulos, 3) as total_modulos,
                   MAX(a.fecha_asignacion) as fecha_asignacion,
                   MAX(COALESCE(a.etiqueta_destino, 'Para Todos')) as etiqueta_destino,
                   MAX(a.mensaje_superadmin) as mensaje_superadmin
            FROM material_capacitacion m
            JOIN asignacion_material a ON m.id = a.material_id
            WHERE a.organizacion_id = ?
            GROUP BY m.id, m.titulo, m.tipo_material, m.enlace_url, m.rol_destino, m.total_modulos
            ORDER BY m.id DESC
        """, (org_id,), fetchall=True) or []

        col_agg_rows = db.execute_query("""
            SELECT p.curso_id,
                   COUNT(DISTINCT p.usuario_id) as con_registro,
                   COALESCE(AVG(CAST(COALESCE(p.porcentaje_avance, 0) AS REAL)), 0.0) as prom_pct,
                   SUM(CASE WHEN COALESCE(p.porcentaje_avance, 0) >= 100 THEN 1 ELSE 0 END) as completados,
                   SUM(CASE WHEN COALESCE(p.porcentaje_avance, 0) > 0 AND COALESCE(p.porcentaje_avance, 0) < 100 THEN 1 ELSE 0 END) as en_progreso,
                   COALESCE(SUM(COALESCE(p.tiempo_dedicado_minutos, 0)), 0) as mins_col
            FROM progreso_cursos p
            JOIN usuarios u ON u.id = p.usuario_id
            WHERE u.rol = 'Aprendiz' AND u.organizacion_id = ?
            GROUP BY p.curso_id
        """, (org_id,), fetchall=True) or []

        where_est = "WHERE u.rol = 'Aprendiz' AND u.organizacion_id = ?"
        params_est = [org_id]

    mapa_col_agg = {r["curso_id"]: r for r in col_agg_rows}
    colecciones_analitica = []
    for c in colecciones_raw:
        cid = c["id"]
        t_mod = int(c["total_modulos"] or 3)
        agg = mapa_col_agg.get(cid, {})
        comp_c = int(agg.get("completados") or 0)
        prog_c = int(agg.get("en_progreso") or 0)
        no_ini_c = max(0, total_aprendices - comp_c - prog_c)
        prom_c = round(float(agg.get("prom_pct") or 0.0), 1)
        colecciones_analitica.append({
            **dict(c),
            "total_aprendices_matriculados": total_aprendices,
            "promedio_avance": prom_c,
            "estudiantes_completados": comp_c,
            "estudiantes_en_progreso": prog_c,
            "estudiantes_no_iniciados": no_ini_c,
            "tiempo_dedicado_minutos": int(agg.get("mins_col") or 0),
            "distribucion_modulos": {f"0_modulos": no_ini_c, f"{t_mod}_modulos": comp_c}
        })

    # Paginación estricta en SQL (25 en 25) para Lista de Estudiantes & Módulos
    if search_clean:
        where_est += " AND (LOWER(u.nombre) LIKE ? OR LOWER(u.correo) LIKE ? OR LOWER(COALESCE(m.nombre, '')) LIKE ?)"
        like_q = f"%{search_clean}%"
        params_est.extend([like_q, like_q, like_q])

    total_est_filtrado = (db.execute_query(
        f"SELECT COUNT(*) as c FROM usuarios u LEFT JOIN usuarios m ON u.mentor_id = m.id {where_est}",
        tuple(params_est), fetchone=True
    ) or {}).get("c", 0)

    offset = (page - 1) * limit
    est_pagina = db.execute_query(f"""
        SELECT u.id, u.nombre, u.correo, u.organizacion_id, o.nombre as organizacion_nombre,
               u.mentor_id, m.nombre as mentor_nombre,
               COALESCE((SELECT AVG(CAST(COALESCE(p.porcentaje_avance, 0) AS REAL)) FROM progreso_cursos p WHERE p.usuario_id = u.id), 0.0) as promedio_avance,
               MAX(
                   COALESCE((SELECT SUM(COALESCE(p.modulos_completados, 0)) FROM progreso_cursos p WHERE p.usuario_id = u.id), 0),
                   COALESCE((SELECT COUNT(*) FROM certificados_modulos cm WHERE cm.usuario_id = u.id), 0)
               ) as total_modulos_completados,
               COALESCE((SELECT AVG(CAST(COALESCE(pq.calificacion, 0) AS REAL)) FROM progreso_quizzes pq WHERE pq.aprendiz_id = u.id), 0.0) as promedio_quizzes,
               MAX(
                   COALESCE((SELECT SUM(COALESCE(rat.duracion_minutos, 0)) FROM registro_actividad_tiempo rat WHERE rat.usuario_id = u.id), 0),
                   COALESCE((SELECT SUM(COALESCE(p.tiempo_dedicado_minutos, 0)) FROM progreso_cursos p WHERE p.usuario_id = u.id), 0),
                   COALESCE(u.minutos_dedicados_totales, 0)
               ) as tiempo_dedicado_minutos
        FROM usuarios u
        LEFT JOIN organizaciones o ON u.organizacion_id = o.id
        LEFT JOIN usuarios m ON u.mentor_id = m.id
        {where_est}
        ORDER BY u.nombre ASC
        LIMIT ? OFFSET ?
    """, tuple(params_est + [limit, offset]), fetchall=True) or []

    # Cargar progreso de cursos únicamente para los <= 25 estudiantes de la página actual
    est_ids_pag = [e["id"] for e in est_pagina]
    progs_pag_map: Dict[int, list] = {}
    if est_ids_pag:
        ph_u = ",".join("?" for _ in est_ids_pag)
        progs_pag = db.execute_query(f"""
            SELECT p.usuario_id, p.curso_id, COALESCE(mc.titulo, 'Módulo Institucional') as titulo,
                   COALESCE(mc.total_modulos, 3) as total_modulos,
                   COALESCE(p.modulos_completados, 0) as modulos_completados,
                   COALESCE(p.porcentaje_avance, 0) as porcentaje_avance,
                   COALESCE(p.tiempo_dedicado_minutos, 0) as tiempo_dedicado_minutos,
                   COALESCE(p.estado, 'En Progreso') as estado
            FROM progreso_cursos p
            LEFT JOIN material_capacitacion mc ON mc.id = p.curso_id
            WHERE p.usuario_id IN ({ph_u})
        """, tuple(est_ids_pag), fetchall=True) or []
        for pp in progs_pag:
            progs_pag_map.setdefault(pp["usuario_id"], []).append(dict(pp))

    estudiantes_detalle = []
    total_mods_cols = sum(int(c["total_modulos"] or 3) for c in colecciones_raw)
    for e in est_pagina:
        estudiantes_detalle.append({
            "usuario_id": e["id"],
            "nombre": e["nombre"],
            "correo": e["correo"],
            "organizacion_id": e.get("organizacion_id"),
            "organizacion_nombre": e.get("organizacion_nombre") or org_info.get("nombre"),
            "mentor_id": e.get("mentor_id"),
            "mentor_nombre": e.get("mentor_nombre") or "Sin Mentor Asignado",
            "promedio_avance": round(float(e.get("promedio_avance") or 0.0), 1),
            "total_modulos_completados": int(e.get("total_modulos_completados") or 0),
            "total_modulos_asignados": total_mods_cols,
            "tiempo_dedicado_minutos": int(e.get("tiempo_dedicado_minutos") or 0),
            "cursos": progs_pag_map.get(e["id"], [])
        })

    # Mentores y admins (limitados para respuesta ligera; conteo exacto viene en KPIs)
    if org_id == 0:
        mentores_res = db.execute_query("SELECT id, nombre, correo, organizacion_id FROM usuarios WHERE rol = 'Mentor' AND organizacion_id IS NOT NULL ORDER BY nombre ASC LIMIT 50", fetchall=True) or []
        admins_res = db.execute_query("SELECT id, nombre, correo, organizacion_id FROM usuarios WHERE rol = 'Administrador' AND organizacion_id IS NOT NULL ORDER BY nombre ASC LIMIT 50", fetchall=True) or []
    else:
        mentores_res = db.execute_query("SELECT id, nombre, correo, organizacion_id FROM usuarios WHERE rol = 'Mentor' AND organizacion_id = ? ORDER BY nombre ASC LIMIT 50", (org_id,), fetchall=True) or []
        admins_res = db.execute_query("SELECT id, nombre, correo, organizacion_id FROM usuarios WHERE rol = 'Administrador' AND organizacion_id = ? ORDER BY nombre ASC LIMIT 50", (org_id,), fetchall=True) or []

    tasa_finalizacion = (
        round((modulos_completados_tot / max(1, modulos_posibles_tot)) * 100, 1) if modulos_posibles_tot > 0 else prom_general
    )

    respuesta = {
        "status": "success",
        "es_vista_global": org_id == 0,
        "organizacion": org_info,
        "kpis": {
            "total_instituciones": len(comparativa),
            "total_administradores": total_admins,
            "total_mentores": total_mentores,
            "total_aprendices": total_aprendices,
            "total_colecciones": len(colecciones_analitica),
            "promedio_general_org": prom_general,
            "porcentaje_avance_manual": org_info.get("porcentaje_avance_manual"),
            "modulos_completados_totales": modulos_completados_tot,
            "modulos_asignados_totales": modulos_posibles_tot,
            "tasa_finalizacion_org": tasa_finalizacion,
            "horas_estudio_totales": horas_totales
        },
        "paginacion_estudiantes": {
            "page": page,
            "limit": limit,
            "total": int(total_est_filtrado or 0),
            "total_pages": max(1, (int(total_est_filtrado or 0) + limit - 1) // limit)
        },
        "instituciones_comparativa": comparativa,
        "colecciones": colecciones_analitica,
        "estudiantes": estudiantes_detalle,
        "mentores": [dict(m) for m in mentores_res],
        "administradores": [dict(ad) for ad in admins_res]
    }
    cache_metricas_guardar(cache_key, respuesta, ttl=30.0)
    return respuesta


@router.post("/api/superadmin/control-avance/institucion")
def controlar_avance_institucion(datos: ControlAvanceInstitucionReq):
    """Permite al Superadministrador definir o restablecer manualmente el porcentaje de avance de una institución y sincronizarlo en Azure SQL"""
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (datos.organizacion_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="La institución seleccionada no existe.")

    pct_val = round(max(0.0, min(100.0, float(datos.porcentaje_avance))), 1) if datos.porcentaje_avance is not None else None
    db.execute_query(
        "UPDATE organizaciones SET porcentaje_avance_manual = ? WHERE id = ?",
        (pct_val, datos.organizacion_id),
        commit=True
    )

    aprendices_actualizados = 0
    if pct_val is not None and datos.sincronizar_aprendices:
        aprendices = db.execute_query(
            "SELECT id FROM usuarios WHERE organizacion_id = ? AND rol = 'Aprendiz'",
            (datos.organizacion_id,),
            fetchall=True
        ) or []
        cols = db.execute_query("""
            SELECT DISTINCT m.id, COALESCE(m.total_modulos, 3) as total_modulos
            FROM material_capacitacion m
            JOIN asignacion_material a ON m.id = a.material_id
            WHERE a.organizacion_id = ?
        """, (datos.organizacion_id,), fetchall=True) or []
        if not cols:
            cols = db.execute_query("SELECT id, COALESCE(total_modulos, 3) as total_modulos FROM material_capacitacion WHERE rol_destino != 'Mentor' ORDER BY id ASC LIMIT 2", fetchall=True) or []
            for c_item in cols:
                ya_a = db.execute_query("SELECT id FROM asignacion_material WHERE material_id = ? AND organizacion_id = ?", (c_item["id"], datos.organizacion_id), fetchone=True)
                if not ya_a:
                    db.execute_query("INSERT INTO asignacion_material (material_id, organizacion_id, destinatario_tipo, fecha_asignacion) VALUES (?, ?, 'Institución', DATETIME('now', 'localtime'))", (c_item["id"], datos.organizacion_id), commit=True)

        estado_calc = "Completado" if pct_val >= 100 else ("En Progreso" if pct_val > 0 else "No Iniciado")
        t_mins = datos.tiempo_dedicado_minutos if datos.tiempo_dedicado_minutos is not None else int(round((pct_val / 100.0) * 120))
        for ap in aprendices:
            aprendices_actualizados += 1
            for c_item in cols:
                t_mod = int(c_item.get("total_modulos") or 3)
                m_comp = int(round((pct_val / 100.0) * t_mod))
                ex_p = db.execute_query("SELECT id FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?", (ap["id"], c_item["id"]), fetchone=True)
                if ex_p:
                    db.execute_query("""
                        UPDATE progreso_cursos
                        SET porcentaje_avance = ?, modulos_completados = ?, estado = ?, tiempo_dedicado_minutos = ?, fecha_actualizacion = DATETIME('now', 'localtime')
                        WHERE id = ?
                    """, (pct_val, m_comp, estado_calc, t_mins, ex_p["id"]), commit=True)
                else:
                    db.execute_query("""
                        INSERT INTO progreso_cursos (usuario_id, curso_id, porcentaje_avance, modulos_completados, estado, tiempo_dedicado_minutos, fecha_actualizacion)
                        VALUES (?, ?, ?, ?, ?, ?, DATETIME('now', 'localtime'))
                    """, (ap["id"], c_item["id"], pct_val, m_comp, estado_calc, t_mins), commit=True)

    try:
        replicador_azure.marcar("organizaciones")
        replicador_azure.marcar("progreso_cursos")
        replicador_azure.marcar("asignacion_material")
    except Exception:
        pass

    msg = (
        f"Avance de '{org['nombre']}' fijado manualmente en {pct_val}% ({aprendices_actualizados} aprendices sincronizados en Azure SQL)."
        if pct_val is not None
        else f"Modo automático restaurado para '{org['nombre']}'."
    )
    registrar_movimiento("SuperAdmin", "Control_Avance", "Ajuste_Manual_Institucion", "EXITO", msg, organizacion_id=datos.organizacion_id, organizacion_nombre=org["nombre"], usuario_rol="Super Administrador")
    return {"status": "success", "mensaje": msg, "porcentaje_avance": pct_val, "aprendices_actualizados": aprendices_actualizados}


@router.post("/api/superadmin/control-avance/grupo")
def controlar_avance_grupo(datos: ControlAvanceGrupoReq):
    """Permite al Superadministrador ajustar manualmente el avance, módulos y estado de un grupo de trabajo (por mentor o toda la institución)"""
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (datos.organizacion_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="La institución seleccionada no existe.")

    if datos.mentor_id:
        aprendices = db.execute_query(
            "SELECT id, nombre FROM usuarios WHERE organizacion_id = ? AND mentor_id = ? AND rol = 'Aprendiz'",
            (datos.organizacion_id, datos.mentor_id),
            fetchall=True
        ) or []
    else:
        aprendices = db.execute_query(
            "SELECT id, nombre FROM usuarios WHERE organizacion_id = ? AND rol = 'Aprendiz'",
            (datos.organizacion_id,),
            fetchall=True
        ) or []

    if not aprendices:
        raise HTTPException(status_code=400, detail="No hay aprendices registrados en el grupo seleccionado.")

    if datos.curso_id:
        cols = db.execute_query("SELECT id, COALESCE(total_modulos, 3) as total_modulos FROM material_capacitacion WHERE id = ?", (datos.curso_id,), fetchall=True) or []
    else:
        cols = db.execute_query("""
            SELECT DISTINCT m.id, COALESCE(m.total_modulos, 3) as total_modulos
            FROM material_capacitacion m
            JOIN asignacion_material a ON m.id = a.material_id
            WHERE a.organizacion_id = ?
        """, (datos.organizacion_id,), fetchall=True) or []
        if not cols:
            cols = db.execute_query("SELECT id, COALESCE(total_modulos, 3) as total_modulos FROM material_capacitacion WHERE rol_destino != 'Mentor' ORDER BY id ASC LIMIT 2", fetchall=True) or []
            for c_item in cols:
                db.execute_query("INSERT INTO asignacion_material (material_id, organizacion_id, destinatario_tipo, fecha_asignacion) VALUES (?, ?, 'Institución', DATETIME('now', 'localtime'))", (c_item["id"], datos.organizacion_id), commit=True)

    pct_val = round(max(0.0, min(100.0, float(datos.porcentaje_avance))), 1)
    estado_final = datos.estado or ("Completado" if pct_val >= 100 else ("En Progreso" if pct_val > 0 else "No Iniciado"))
    t_mins = datos.tiempo_dedicado_minutos if datos.tiempo_dedicado_minutos is not None else 60

    for ap in aprendices:
        for c_item in cols:
            t_mod = int(c_item.get("total_modulos") or 3)
            m_comp = datos.modulos_completados if datos.modulos_completados is not None else int(round((pct_val / 100.0) * t_mod))
            m_comp = max(0, min(t_mod, int(m_comp)))
            ex_p = db.execute_query("SELECT id FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?", (ap["id"], c_item["id"]), fetchone=True)
            if ex_p:
                db.execute_query("""
                    UPDATE progreso_cursos
                    SET porcentaje_avance = ?, modulos_completados = ?, estado = ?, tiempo_dedicado_minutos = ?, fecha_actualizacion = DATETIME('now', 'localtime')
                    WHERE id = ?
                """, (pct_val, m_comp, estado_final, t_mins, ex_p["id"]), commit=True)
            else:
                db.execute_query("""
                    INSERT INTO progreso_cursos (usuario_id, curso_id, porcentaje_avance, modulos_completados, estado, tiempo_dedicado_minutos, fecha_actualizacion)
                    VALUES (?, ?, ?, ?, ?, ?, DATETIME('now', 'localtime'))
                """, (ap["id"], c_item["id"], pct_val, m_comp, estado_final, t_mins), commit=True)

    try:
        replicador_azure.marcar("progreso_cursos")
    except Exception:
        pass

    msg = f"Grupo actualizado en '{org['nombre']}': {len(aprendices)} aprendices fijados en {pct_val}% ({estado_final}) en Azure SQL."
    registrar_movimiento("SuperAdmin", "Control_Avance", "Ajuste_Manual_Grupo", "EXITO", msg, organizacion_id=datos.organizacion_id, organizacion_nombre=org["nombre"], usuario_rol="Super Administrador")
    return {"status": "success", "mensaje": msg, "aprendices_actualizados": len(aprendices), "porcentaje_avance": pct_val}


@router.post("/api/superadmin/control-avance/integrante")
def controlar_avance_integrante(datos: ControlAvanceIntegranteReq):
    """Permite al Superadministrador modificar manualmente el avance, módulos completados y estado de un aprendiz o mentor específico en Azure SQL"""
    usr = db.execute_query("SELECT id, nombre, correo, rol, organizacion_id FROM usuarios WHERE id = ?", (datos.usuario_id,), fetchone=True)
    if not usr:
        raise HTTPException(status_code=404, detail="El integrante seleccionado no existe.")

    org_nom = "Plataforma Global"
    if usr.get("organizacion_id"):
        o_r = db.execute_query("SELECT nombre FROM organizaciones WHERE id = ?", (usr["organizacion_id"],), fetchone=True)
        if o_r:
            org_nom = o_r["nombre"]

    if datos.curso_id:
        cols = db.execute_query("SELECT id, COALESCE(total_modulos, 3) as total_modulos FROM material_capacitacion WHERE id = ?", (datos.curso_id,), fetchall=True) or []
    else:
        if usr.get("rol") == "Mentor":
            cols = db.execute_query("SELECT id, COALESCE(total_modulos, 3) as total_modulos FROM material_capacitacion WHERE rol_destino = 'Mentor'", fetchall=True) or []
        else:
            cols = db.execute_query("""
                SELECT DISTINCT m.id, COALESCE(m.total_modulos, 3) as total_modulos
                FROM material_capacitacion m
                JOIN asignacion_material a ON m.id = a.material_id
                WHERE a.organizacion_id = ?
            """, (usr.get("organizacion_id"),), fetchall=True) or []
            if not cols:
                cols = db.execute_query("SELECT id, COALESCE(total_modulos, 3) as total_modulos FROM material_capacitacion WHERE rol_destino != 'Mentor' ORDER BY id ASC LIMIT 2", fetchall=True) or []
                if usr.get("organizacion_id"):
                    for c_item in cols:
                        db.execute_query("INSERT INTO asignacion_material (material_id, organizacion_id, destinatario_tipo, fecha_asignacion) VALUES (?, ?, 'Institución', DATETIME('now', 'localtime'))", (c_item["id"], usr["organizacion_id"]), commit=True)

    pct_val = round(max(0.0, min(100.0, float(datos.porcentaje_avance))), 1)
    estado_final = datos.estado or ("Completado" if pct_val >= 100 else ("En Progreso" if pct_val > 0 else "No Iniciado"))
    t_mins = datos.tiempo_dedicado_minutos if datos.tiempo_dedicado_minutos is not None else 45

    for c_item in cols:
        t_mod = int(c_item.get("total_modulos") or 3)
        m_comp = datos.modulos_completados if datos.modulos_completados is not None else int(round((pct_val / 100.0) * t_mod))
        m_comp = max(0, min(t_mod, int(m_comp)))
        ex_p = db.execute_query("SELECT id FROM progreso_cursos WHERE usuario_id = ? AND curso_id = ?", (usr["id"], c_item["id"]), fetchone=True)
        if ex_p:
            db.execute_query("""
                UPDATE progreso_cursos
                SET porcentaje_avance = ?, modulos_completados = ?, estado = ?, tiempo_dedicado_minutos = ?, fecha_actualizacion = DATETIME('now', 'localtime')
                WHERE id = ?
            """, (pct_val, m_comp, estado_final, t_mins, ex_p["id"]), commit=True)
        else:
            db.execute_query("""
                INSERT INTO progreso_cursos (usuario_id, curso_id, porcentaje_avance, modulos_completados, estado, tiempo_dedicado_minutos, fecha_actualizacion)
                VALUES (?, ?, ?, ?, ?, ?, DATETIME('now', 'localtime'))
            """, (usr["id"], c_item["id"], pct_val, m_comp, estado_final, t_mins), commit=True)

    try:
        replicador_azure.marcar("progreso_cursos")
    except Exception:
        pass

    msg = f"Avance de '{usr['nombre']}' ({usr['rol']}) actualizado manualmente a {pct_val}% ({estado_final}) en Azure SQL."
    registrar_movimiento("SuperAdmin", "Control_Avance", "Ajuste_Manual_Integrante", "EXITO", msg, organizacion_id=usr.get("organizacion_id"), organizacion_nombre=org_nom, usuario_rol="Super Administrador")
    return {"status": "success", "mensaje": msg, "usuario_id": usr["id"], "porcentaje_avance": pct_val, "estado": estado_final}


@router.get("/api/powerbi/exportar-metricas-colecciones.csv")
def exportar_csv_powerbi(organizacion_id: Optional[int] = None):
    """Genera y descarga un archivo CSV con UTF-8 BOM listo para importar directamente en Microsoft Power BI"""
    output = io.StringIO()
    # Escribir UTF-8 BOM
    output.write('\ufeff')
    writer = csv.writer(output, quoting=csv.QUOTE_MINIMAL)

    # Cabecera enriquecida para modelo dimensional Power BI
    writer.writerow([
        "ID_Organizacion",
        "Organizacion",
        "Tipo_Institucion",
        "ID_Coleccion",
        "Coleccion_Titulo",
        "Tipo_Material",
        "Total_Modulos",
        "ID_Estudiante",
        "Estudiante_Nombre",
        "Estudiante_Correo",
        "ID_Mentor",
        "Mentor_Nombre",
        "Modulos_Completados",
        "Modulos_Pendientes",
        "Porcentaje_Avance",
        "Estado_Progreso",
        "Tiempo_Minutos",
        "Tiempo_Horas",
        "Fecha_Actualizacion",
        "URL_Microsoft_Learn"
    ])

    query = """
        SELECT o.id as org_id, o.nombre as org_nombre, o.tipo_organizacion,
               m.id as col_id, m.titulo as col_titulo, m.tipo_material, COALESCE(m.total_modulos, 3) as total_modulos, m.enlace_url,
               u.id as usr_id, u.nombre as usr_nombre, u.correo as usr_correo,
               u.mentor_id, COALESCE(men.nombre, 'Sin Mentor') as mentor_nombre,
               COALESCE(p.modulos_completados, 0) as modulos_comp,
               COALESCE(p.porcentaje_avance, 0.0) as pct_avance,
               COALESCE(p.tiempo_dedicado_minutos, 0) as tiempo_min,
               COALESCE(p.estado, 'No Iniciado') as estado,
               COALESCE(p.fecha_actualizacion, CURRENT_TIMESTAMP) as fecha_act
        FROM organizaciones o
        JOIN usuarios u ON u.organizacion_id = o.id AND u.rol = 'Aprendiz'
        LEFT JOIN usuarios men ON u.mentor_id = men.id
        JOIN asignacion_material a ON a.organizacion_id = o.id
        JOIN material_capacitacion m ON m.id = a.material_id
        LEFT JOIN progreso_cursos p ON p.usuario_id = u.id AND p.curso_id = m.id
        WHERE 1=1
    """
    params = []
    if organizacion_id:
        query += " AND o.id = ?"
        params.append(organizacion_id)

    query += " ORDER BY o.nombre, m.titulo, u.nombre"
    filas = db.execute_query(query, tuple(params), fetchall=True) or []

    for f in filas:
        t_mod = f["total_modulos"]
        m_comp = f["modulos_comp"]
        m_pend = max(0, t_mod - m_comp)
        pct = round((m_comp / max(1, t_mod)) * 100, 1) if t_mod > 0 else f["pct_avance"]
        t_min = f["tiempo_min"]
        t_hrs = round(t_min / 60.0, 2)
        estado = "Completado" if m_comp >= t_mod and t_mod > 0 else ("En Progreso" if m_comp > 0 else "No Iniciado")

        writer.writerow([
            f["org_id"],
            f["org_nombre"],
            f["tipo_organizacion"],
            f["col_id"],
            f["col_titulo"],
            f["tipo_material"],
            t_mod,
            f["usr_id"],
            f["usr_nombre"],
            f["usr_correo"],
            f["mentor_id"] or "",
            f["mentor_nombre"],
            m_comp,
            m_pend,
            pct,
            estado,
            t_min,
            t_hrs,
            f["fecha_act"],
            f["enlace_url"]
        ])

    csv_content = output.getvalue()
    timestamp_str = datetime.now().strftime("%Y%m%d_%H%M")
    nombre_archivo = f"reporte_powerbi_edtech_colecciones_{timestamp_str}.csv"

    return Response(
        content=csv_content.encode("utf-8-sig"),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f"attachment; filename={nombre_archivo}",
            "Access-Control-Allow-Origin": "*"
        }
    )


@router.get("/api/powerbi/metricas-organizaciones-json")
def obtener_dataset_powerbi_json(organizacion_id: Optional[int] = None):
    """Endpoint REST JSON para integración en tiempo real con Power BI Service / Desktop Web Connector"""
    query = """
        SELECT o.id as org_id, o.nombre as org_nombre, o.tipo_organizacion,
               m.id as col_id, m.titulo as col_titulo, m.tipo_material, COALESCE(m.total_modulos, 3) as total_modulos, m.enlace_url,
               u.id as usr_id, u.nombre as usr_nombre, u.correo as usr_correo,
               u.mentor_id, COALESCE(men.nombre, 'Sin Mentor') as mentor_nombre,
               COALESCE(p.modulos_completados, 0) as modulos_comp,
               COALESCE(p.porcentaje_avance, 0.0) as pct_avance,
               COALESCE(p.tiempo_dedicado_minutos, 0) as tiempo_min,
               COALESCE(p.estado, 'No Iniciado') as estado,
               COALESCE(p.fecha_actualizacion, CURRENT_TIMESTAMP) as fecha_act
        FROM organizaciones o
        JOIN usuarios u ON u.organizacion_id = o.id AND u.rol = 'Aprendiz'
        LEFT JOIN usuarios men ON u.mentor_id = men.id
        JOIN asignacion_material a ON a.organizacion_id = o.id
        JOIN material_capacitacion m ON m.id = a.material_id
        LEFT JOIN progreso_cursos p ON p.usuario_id = u.id AND p.curso_id = m.id
        WHERE 1=1
    """
    params = []
    if organizacion_id:
        query += " AND o.id = ?"
        params.append(organizacion_id)

    query += " ORDER BY o.nombre, m.titulo, u.nombre"
    filas = db.execute_query(query, tuple(params), fetchall=True) or []

    datos = []
    for f in filas:
        t_mod = f["total_modulos"]
        m_comp = f["modulos_comp"]
        pct = round((m_comp / max(1, t_mod)) * 100, 1) if t_mod > 0 else f["pct_avance"]
        datos.append({
            "ID_Organizacion": f["org_id"],
            "Organizacion": f["org_nombre"],
            "Tipo_Institucion": f["tipo_organizacion"],
            "ID_Coleccion": f["col_id"],
            "Coleccion_Titulo": f["col_titulo"],
            "Tipo_Material": f["tipo_material"],
            "Total_Modulos": t_mod,
            "ID_Estudiante": f["usr_id"],
            "Estudiante_Nombre": f["usr_nombre"],
            "Estudiante_Correo": f["usr_correo"],
            "ID_Mentor": f["mentor_id"],
            "Mentor_Nombre": f["mentor_nombre"],
            "Modulos_Completados": m_comp,
            "Modulos_Pendientes": max(0, t_mod - m_comp),
            "Porcentaje_Avance": pct,
            "Estado_Progreso": "Completado" if m_comp >= t_mod and t_mod > 0 else ("En Progreso" if m_comp > 0 else "No Iniciado"),
            "Tiempo_Minutos": f["tiempo_min"],
            "Tiempo_Horas": round(f["tiempo_min"] / 60.0, 2),
            "Fecha_Actualizacion": f["fecha_act"],
            "URL_Microsoft_Learn": f["enlace_url"]
        })

    return {
        "status": "success",
        "total_registros": len(datos),
        "dataset": datos
    }


# =====================================================================
# BUZÓN DE COMUNICADOS UNIDIRECCIONAL (SUPERADMIN -> ADMINISTRADORES)
# =====================================================================

@router.post("/api/comunicados/enviar")
def enviar_comunicado_oficial(datos: EnviarComunicadoReq):
    """
    Cadena de comunicados unidireccionales (sin respuesta):
    - Super Administrador -> Administradores Institucionales (todas o 1 institución)
    - Administrador Institucional -> Mentores y/o Aprendices de su institución
    - Mentor -> Aprendices de su propio grupo
    - Aprendiz -> Prohibido (403)
    """
    rol_req = (datos.remitente_rol or "").strip()
    if rol_req not in ("Super Administrador", "Administrador", "Mentor"):
        raise HTTPException(status_code=403, detail="Acceso denegado: Tu rol es de solo lectura en el buzón de comunicados.")

    rem_nombre = rol_req
    rem_org_id = None
    if datos.remitente_id:
        u_verif = db.execute_query("SELECT id, nombre, rol, organizacion_id, correo FROM usuarios WHERE id = ?", (datos.remitente_id,), fetchone=True)
        if not u_verif:
            raise HTTPException(status_code=403, detail="Remitente no encontrado.")
        rol_db = str(u_verif.get("rol") or "").strip()
        if rol_db not in ("Super Administrador", "Administrador", "Mentor"):
            raise HTTPException(status_code=403, detail="Acceso denegado: Solo Superadministradores, Administradores y Mentores pueden emitir avisos.")
        rol_req = rol_db
        rem_nombre = u_verif.get("nombre") or rol_db
        rem_org_id = u_verif.get("organizacion_id")

    titulo = (datos.titulo or "").strip()
    mensaje = (datos.mensaje or "").strip()
    if not titulo or not mensaje:
        raise HTTPException(status_code=400, detail="El título y el mensaje del comunicado son obligatorios.")

    org_id_val = None
    org_nombre = "Todas las Instituciones"
    dest_rol = "Administrador"
    mentor_emisor_id = None

    if rol_req == "Super Administrador":
        dest_rol = "Administrador"
        if datos.organizacion_id is not None and str(datos.organizacion_id).strip() not in ("", "0", "all", "todas", "null", "None"):
            try:
                org_id_val = int(datos.organizacion_id)
                org_row = db.execute_query("SELECT nombre FROM organizaciones WHERE id = ?", (org_id_val,), fetchone=True)
                if not org_row:
                    raise HTTPException(status_code=404, detail="Institución destinataria no encontrada.")
                org_nombre = org_row["nombre"]
            except HTTPException:
                raise
            except Exception:
                org_id_val = None
    elif rol_req == "Administrador":
        org_id_val = rem_org_id or (int(datos.organizacion_id) if datos.organizacion_id else None)
        if not org_id_val:
            raise HTTPException(status_code=400, detail="No se identificó la institución del administrador.")
        org_row = db.execute_query("SELECT nombre FROM organizaciones WHERE id = ?", (org_id_val,), fetchone=True)
        org_nombre = org_row["nombre"] if org_row else f"Institución #{org_id_val}"
        # El Administrador Institucional envía comunicados EXCLUSIVAMENTE a sus Mentores
        dest_rol = "Mentor"
    elif rol_req == "Mentor":
        org_id_val = rem_org_id or (int(datos.organizacion_id) if datos.organizacion_id else None)
        org_row = db.execute_query("SELECT nombre FROM organizaciones WHERE id = ?", (org_id_val,), fetchone=True) if org_id_val else None
        org_nombre = (org_row["nombre"] if org_row else "Mi Institución") + " · Mi Grupo"
        dest_rol = "Aprendiz"
        mentor_emisor_id = datos.remitente_id or datos.mentor_id

    ahora_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    fecha_ev = (datos.fecha_evento or "").strip() or None
    enlace_ev = (datos.enlace_evento or "").strip() or None
    correo_rem = (datos.remitente_correo or "alexander.nino.583@gmail.com").strip()

    # Flujo Unificado Catálogo + Buzón: si el Superadmin adjunta una colección en el comunicado,
    # verificar duplicidad histórica en Azure SQL y registrarla en asignacion_material + envios_colecciones
    # para que aparezca de inmediato en Contenidos Oficiales Recibidos de la institución destino.
    tablas_sync_com = ["comunicados_institucionales"]
    coleccion_adjunta = None
    orgs_destino_col = []
    if rol_req == "Super Administrador" and enlace_ev:
        coleccion_adjunta = db.execute_query(
            """SELECT id, titulo, enlace_url, tipo_material, total_modulos
               FROM material_capacitacion
               WHERE LOWER(TRIM(COALESCE(enlace_url, ''))) = LOWER(TRIM(?))
               ORDER BY id DESC LIMIT 1""",
            (enlace_ev,),
            fetchone=True,
        )
        if coleccion_adjunta:
            if org_id_val:
                orgs_destino_col = [{"id": org_id_val, "nombre": org_nombre}]
            else:
                orgs_destino_col = db.execute_query("SELECT id, nombre FROM organizaciones WHERE estado_activo = 1", fetchall=True) or []

            for od in orgs_destino_col:
                fecha_prev = _buscar_envio_previo_unificado(
                    organizacion_id=od["id"],
                    material_id=coleccion_adjunta["id"],
                    titulo_mat=coleccion_adjunta.get("titulo") or "",
                    enlace_url=coleccion_adjunta.get("enlace_url") or enlace_ev,
                    tipo_dest="Institución",
                    id_dest=None,
                )
                if fecha_prev:
                    raise HTTPException(
                        status_code=400,
                        detail=(
                            f"⚠️ ¡Envío Bloqueado por Duplicado! La colección '{coleccion_adjunta['titulo']}' "
                            f"ya fue enviada previamente a '{od['nombre']}' en la fecha y hora exacta: {fecha_prev}."
                        ),
                    )

    com_id = db.execute_query(
        """INSERT INTO comunicados_institucionales (
               titulo, mensaje, fecha_evento, enlace_evento,
               organizacion_id, organizacion_nombre,
               destinatario_rol, mentor_id, remitente_rol,
               remitente_id, remitente_nombre, remitente_correo, fecha_envio
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (titulo, mensaje, fecha_ev, enlace_ev, org_id_val, org_nombre, dest_rol, mentor_emisor_id, rol_req, datos.remitente_id, rem_nombre, correo_rem, ahora_str),
        return_id=True,
        commit=True
    )

    if coleccion_adjunta and orgs_destino_col:
        for od in orgs_destino_col:
            db.execute_query(
                """INSERT INTO asignacion_material (
                       material_id, organizacion_id, destinatario_tipo, destinatario_id,
                       etiqueta_destino, mensaje_superadmin, asignado_por_id, asignado_por_rol, fecha_asignacion,
                       titulo_snapshot, enlace_url_snapshot, total_modulos_snapshot, tipo_material_snapshot
                   ) VALUES (?, ?, 'Institución', NULL, 'Para Todos', ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    coleccion_adjunta["id"],
                    od["id"],
                    f"{titulo}: {mensaje}"[:500],
                    datos.remitente_id,
                    rol_req,
                    ahora_str,
                    coleccion_adjunta.get("titulo"),
                    coleccion_adjunta.get("enlace_url") or enlace_ev,
                    int(coleccion_adjunta.get("total_modulos") or 3),
                    coleccion_adjunta.get("tipo_material") or "Colección Microsoft",
                ),
                commit=True,
            )
            for tabla_hist in ("historial_envios_colecciones", "envios_colecciones"):
                try:
                    db.execute_query(
                        f"""INSERT INTO {tabla_hist} (
                               material_id, titulo_coleccion, enlace_url, tipo_material, total_modulos,
                               organizacion_id, organizacion_nombre, destinatario_tipo, destinatario_id,
                               etiqueta_destino, mensaje_superadmin, remitente_rol, fecha_envio
                           ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Institución', 0, 'Para Todos', ?, ?, ?)""",
                        (
                            coleccion_adjunta["id"],
                            coleccion_adjunta.get("titulo"),
                            coleccion_adjunta.get("enlace_url") or enlace_ev,
                            coleccion_adjunta.get("tipo_material") or "Colección Microsoft",
                            coleccion_adjunta.get("total_modulos") or 3,
                            od["id"],
                            od["nombre"],
                            f"{titulo}: {mensaje}"[:500],
                            rol_req,
                            ahora_str,
                        ),
                        commit=True,
                    )
                except Exception:
                    pass
        tablas_sync_com.extend(["asignacion_material", "historial_envios_colecciones", "envios_colecciones"])

    try:
        VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
        replicador_azure.sincronizar_inmediato(tablas_sync_com)
    except Exception:
        pass

    registrar_movimiento(rol_req, "Comunicados", "Enviar_Comunicado", "EXITO", f"Comunicado '{titulo}' enviado a {dest_rol} ({org_nombre})")
    return {
        "status": "success",
        "mensaje": f"✓ Comunicado '{titulo}' enviado con éxito a {dest_rol} ({org_nombre}).",
        "id": com_id
    }


@router.get("/api/comunicados/listar")
def listar_comunicados_buzon(usuario_id: Optional[int] = None, rol: Optional[str] = None, organizacion_id: Optional[int] = None):
    """Lista comunicados recibidos (solo lectura, sin respuesta) y enviados según la cadena jerárquica del rol."""
    rol_norm = (rol or "").strip()
    u_info = db.execute_query("SELECT id, rol, organizacion_id, mentor_id FROM usuarios WHERE id = ?", (usuario_id,), fetchone=True) if usuario_id else None
    if u_info:
        if not organizacion_id:
            organizacion_id = u_info.get("organizacion_id")
        if not rol_norm:
            rol_norm = str(u_info.get("rol") or "").strip()
    mentor_asignado_id = u_info.get("mentor_id") if u_info else None

    if rol_norm == "Super Administrador":
        enviados = db.execute_query(
            """SELECT c.*,
                      (SELECT COUNT(*) FROM comunicados_leidos l WHERE l.comunicado_id = c.id) as total_lecturas
               FROM comunicados_institucionales c
               WHERE COALESCE(c.remitente_rol, 'Super Administrador') = 'Super Administrador'
               ORDER BY c.id DESC""",
            fetchall=True
        ) or []
        return {"status": "success", "data": enviados, "recibidos": [], "enviados": enviados, "no_leidos": 0, "puede_enviar": True, "solo_lectura": False}

    if rol_norm == "Administrador":
        recibidos = db.execute_query(
            """SELECT c.*,
                      CASE WHEN l.id IS NOT NULL THEN 1 ELSE 0 END as leido,
                      l.fecha_lectura
               FROM comunicados_institucionales c
               LEFT JOIN comunicados_leidos l ON l.comunicado_id = c.id AND l.usuario_id = ?
               WHERE COALESCE(c.destinatario_rol, 'Administrador') = 'Administrador'
                 AND (c.organizacion_id IS NULL OR c.organizacion_id = ?)
               ORDER BY c.id DESC""",
            (usuario_id or 0, organizacion_id or 0),
            fetchall=True
        ) or []
        enviados = db.execute_query(
            """SELECT c.*,
                      (SELECT COUNT(*) FROM comunicados_leidos l WHERE l.comunicado_id = c.id) as total_lecturas
               FROM comunicados_institucionales c
               WHERE c.remitente_rol = 'Administrador' AND c.organizacion_id = ?
               ORDER BY c.id DESC""",
            (organizacion_id or 0,),
            fetchall=True
        ) or []
        no_leidos = sum(1 for r in recibidos if not r.get("leido"))
        return {"status": "success", "data": recibidos, "recibidos": recibidos, "enviados": enviados, "no_leidos": no_leidos, "puede_enviar": True, "solo_lectura": False}

    if rol_norm == "Mentor":
        recibidos = db.execute_query(
            """SELECT c.*,
                      CASE WHEN l.id IS NOT NULL THEN 1 ELSE 0 END as leido,
                      l.fecha_lectura
               FROM comunicados_institucionales c
               LEFT JOIN comunicados_leidos l ON l.comunicado_id = c.id AND l.usuario_id = ?
               WHERE c.organizacion_id = ?
                 AND c.remitente_rol = 'Administrador'
                 AND c.destinatario_rol IN ('Mentor', 'Todos')
               ORDER BY c.id DESC""",
            (usuario_id or 0, organizacion_id or 0),
            fetchall=True
        ) or []
        enviados = db.execute_query(
            """SELECT c.*,
                      (SELECT COUNT(*) FROM comunicados_leidos l WHERE l.comunicado_id = c.id) as total_lecturas
               FROM comunicados_institucionales c
               WHERE c.remitente_rol = 'Mentor' AND (c.remitente_id = ? OR c.mentor_id = ?)
               ORDER BY c.id DESC""",
            (usuario_id or 0, usuario_id or 0),
            fetchall=True
        ) or []
        no_leidos = sum(1 for r in recibidos if not r.get("leido"))
        return {"status": "success", "data": recibidos, "recibidos": recibidos, "enviados": enviados, "no_leidos": no_leidos, "puede_enviar": True, "solo_lectura": False}

    if rol_norm in ("Aprendiz", "Estudiante"):
        recibidos = db.execute_query(
            """SELECT c.*,
                      CASE WHEN l.id IS NOT NULL THEN 1 ELSE 0 END as leido,
                      l.fecha_lectura
               FROM comunicados_institucionales c
               LEFT JOIN comunicados_leidos l ON l.comunicado_id = c.id AND l.usuario_id = ?
               WHERE c.organizacion_id = ?
                 AND (
                     (c.remitente_rol = 'Administrador' AND c.destinatario_rol IN ('Aprendiz', 'Todos'))
                     OR (c.remitente_rol = 'Mentor' AND c.destinatario_rol = 'Aprendiz' AND c.mentor_id = ?)
                 )
               ORDER BY c.id DESC""",
            (usuario_id or 0, organizacion_id or 0, mentor_asignado_id or -1),
            fetchall=True
        ) or []
        no_leidos = sum(1 for r in recibidos if not r.get("leido"))
        return {"status": "success", "data": recibidos, "recibidos": recibidos, "enviados": [], "no_leidos": no_leidos, "puede_enviar": False, "solo_lectura": True}

    return {"status": "success", "data": [], "recibidos": [], "enviados": [], "no_leidos": 0, "puede_enviar": False, "solo_lectura": True}


@router.post("/api/comunicados/{comunicado_id}/marcar-leido")
def marcar_comunicado_leido(comunicado_id: int, datos: MarcarComunicadoLeidoReq):
    """Marca un comunicado oficial como leído por el usuario destinatario."""
    existe = db.execute_query(
        "SELECT id FROM comunicados_leidos WHERE comunicado_id = ? AND usuario_id = ?",
        (comunicado_id, datos.usuario_id),
        fetchone=True
    )
    if not existe:
        ahora_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        db.execute_query(
            "INSERT INTO comunicados_leidos (comunicado_id, usuario_id, fecha_lectura) VALUES (?, ?, ?)",
            (comunicado_id, datos.usuario_id, ahora_str),
            commit=True
        )
        try:
            replicador_azure.sincronizar_inmediato(["comunicados_leidos"])
        except Exception:
            pass
    return {"status": "success"}


@router.post("/api/comunicados/marcar-todos-leidos")
def marcar_todos_comunicados_leidos(datos: MarcarComunicadoLeidoReq):
    """Marca todos los comunicados recibidos por el usuario como leídos."""
    u = db.execute_query("SELECT id, rol, organizacion_id, mentor_id FROM usuarios WHERE id = ?", (datos.usuario_id,), fetchone=True) or {}
    rol_u = (datos.rol or u.get("rol") or "Administrador").strip()
    org_id = datos.organizacion_id or u.get("organizacion_id") or 0
    lista_actual = listar_comunicados_buzon(usuario_id=datos.usuario_id, rol=rol_u, organizacion_id=org_id)
    pendientes = [c["id"] for c in (lista_actual.get("recibidos") or []) if not c.get("leido")]
    ahora_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    for cid in pendientes:
        db.execute_query(
            "INSERT INTO comunicados_leidos (comunicado_id, usuario_id, fecha_lectura) VALUES (?, ?, ?)",
            (cid, datos.usuario_id, ahora_str),
            commit=True
        )
    if pendientes:
        try:
            replicador_azure.sincronizar_inmediato(["comunicados_leidos"])
        except Exception:
            pass
    return {"status": "success", "marcados": len(pendientes)}


@router.get("/api/organizaciones/{org_id}/colecciones-enviadas")
def listar_colecciones_enviadas_por_organizacion(org_id: int):
    """Lista las colecciones enviadas a una institución específica usando su instantánea (snapshot) independiente en Azure SQL."""
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Institución no encontrada.")

    filas = db.execute_query(
        """SELECT a.material_id,
                  MIN(a.id) as asignacion_id,
                  COALESCE(MAX(a.titulo_snapshot), m.titulo) as titulo,
                  COALESCE(MAX(a.enlace_url_snapshot), m.enlace_url) as enlace_url,
                  COALESCE(MAX(a.total_modulos_snapshot), m.total_modulos, 3) as total_modulos,
                  COALESCE(MAX(a.tipo_material_snapshot), m.tipo_material, 'Colección Microsoft') as tipo_material,
                  MAX(COALESCE(a.etiqueta_destino, 'Para Todos')) as etiqueta_destino,
                  MAX(a.mensaje_superadmin) as mensaje_superadmin,
                  MIN(a.fecha_asignacion) as fecha_envio
           FROM asignacion_material a
           LEFT JOIN material_capacitacion m ON m.id = a.material_id
           WHERE a.organizacion_id = ?
           GROUP BY a.material_id, m.titulo, m.enlace_url, m.total_modulos, m.tipo_material
           ORDER BY MIN(a.id) DESC""",
        (org_id,),
        fetchall=True,
    ) or []
    return {
        "status": "success",
        "organizacion": org,
        "data": filas,
    }


@router.put("/api/organizaciones/{org_id}/colecciones-enviadas/{material_id}")
def editar_coleccion_para_institucion(org_id: int, material_id: int, datos: EditarColeccionInstitucionReq):
    """
    Edita el título, enlace, cantidad de módulos o mensaje de una colección EXCLUSIVAMENTE para una institución específica
    (sin alterar el Catálogo Maestro ni las colecciones enviadas a otras instituciones).
    """
    org = db.execute_query("SELECT id, nombre FROM organizaciones WHERE id = ?", (org_id,), fetchone=True)
    if not org:
        raise HTTPException(status_code=404, detail="Institución no encontrada.")

    existe = db.execute_query(
        "SELECT id FROM asignacion_material WHERE organizacion_id = ? AND material_id = ? LIMIT 1",
        (org_id, material_id),
        fetchone=True,
    )
    if not existe:
        raise HTTPException(status_code=404, detail="Esta colección no se encuentra enviada a la institución seleccionada.")

    titulo_limpio = (datos.titulo or "").strip()
    url_limpia = (datos.enlace_url or "").strip()
    if not titulo_limpio or not url_limpia:
        raise HTTPException(status_code=400, detail="El título y el enlace de la colección son obligatorios.")
    total_mod = max(1, min(30, int(datos.total_modulos or 3)))
    tipo_limpio = (datos.tipo_material or "Colección Microsoft").strip()
    msg_limpio = (datos.mensaje_superadmin or "").strip() if datos.mensaje_superadmin is not None else None

    # 1. Actualizar instantánea EXCLUSIVAMENTE para esta institución en asignacion_material
    if msg_limpio is not None:
        db.execute_query(
            """UPDATE asignacion_material
               SET titulo_snapshot = ?, enlace_url_snapshot = ?, total_modulos_snapshot = ?,
                   tipo_material_snapshot = ?, mensaje_superadmin = ?
               WHERE organizacion_id = ? AND material_id = ?""",
            (titulo_limpio, url_limpia, total_mod, tipo_limpio, msg_limpio or None, org_id, material_id),
            commit=True,
        )
    else:
        db.execute_query(
            """UPDATE asignacion_material
               SET titulo_snapshot = ?, enlace_url_snapshot = ?, total_modulos_snapshot = ?,
                   tipo_material_snapshot = ?
               WHERE organizacion_id = ? AND material_id = ?""",
            (titulo_limpio, url_limpia, total_mod, tipo_limpio, org_id, material_id),
            commit=True,
        )

    # 2. Actualizar registro histórico de envío SOLO para esta institución
    for tabla_hist in ("envios_colecciones", "historial_envios_colecciones"):
        try:
            db.execute_query(
                f"""UPDATE {tabla_hist}
                    SET titulo_coleccion = ?, enlace_url = ?, total_modulos = ?, tipo_material = ?
                    WHERE organizacion_id = ? AND material_id = ?""",
                (titulo_limpio, url_limpia, total_mod, tipo_limpio, org_id, material_id),
                commit=True,
            )
        except Exception:
            pass

    # 3. Recalcular porcentajes de progreso de los usuarios de ESTA institución para esta colección
    progs_org = db.execute_query(
        """SELECT p.id, p.modulos_completados
           FROM progreso_cursos p
           JOIN usuarios u ON u.id = p.usuario_id
           WHERE u.organizacion_id = ? AND p.curso_id = ?""",
        (org_id, material_id),
        fetchall=True,
    ) or []
    for po in progs_org:
        mc_val = min(total_mod, int(po.get("modulos_completados") or 0))
        pct_new = min(100.0, round((mc_val / total_mod) * 100.0, 1))
        est_new = "Completado" if pct_new >= 100.0 else ("En Progreso" if mc_val > 0 else "No Iniciado")
        db.execute_query(
            "UPDATE progreso_cursos SET modulos_completados = ?, porcentaje_avance = ?, estado = ? WHERE id = ?",
            (mc_val, pct_new, est_new, po["id"]),
            commit=True,
        )

    invalidar_cache_metricas()
    try:
        VERSION_CAMBIOS["global"] = int(VERSION_CAMBIOS.get("global", 1)) + 1
        replicador_azure.sincronizar_inmediato([
            "asignacion_material",
            "envios_colecciones",
            "historial_envios_colecciones",
            "progreso_cursos",
        ])
    except Exception:
        pass

    registrar_movimiento(
        "SuperAdmin",
        "Colecciones",
        "Editar_Coleccion_Institucion",
        "EXITO",
        f"Institución '{org['nombre']}' · Colección #{material_id} actualizada a '{titulo_limpio}' ({total_mod} módulos)"
    )
    return {
        "status": "success",
        "mensaje": f"✓ Colección actualizada exclusivamente para '{org['nombre']}' ({total_mod} módulos) y sincronizada en Azure SQL.",
        "data": {
            "organizacion_id": org_id,
            "material_id": material_id,
            "titulo": titulo_limpio,
            "enlace_url": url_limpia,
            "total_modulos": total_mod,
            "tipo_material": tipo_limpio,
            "mensaje_superadmin": msg_limpio,
        }
    }

