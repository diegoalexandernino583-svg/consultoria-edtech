"""
Punto de entrada principal de la aplicación FastAPI - Consultoría EdTech.
Responsable únicamente de la inicialización de la app, configuración de CORS/Middleware,
registro de APIRouters modulares y montaje de archivos estáticos.
"""
import os
import re
import secrets
import time
import webbrowser
import threading
from urllib.parse import unquote

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse

import app.core as core
import database
import models
from app.core import (
    BASE_DIR,
    db,
    cache_ips_bloqueadas,
    RUTAS_HONEYPOT_BOTS,
    RE_USER_AGENT_MALICIOSO,
    obtener_ip_cliente,
    bloquear_ip_inmediatamente,
    enviar_alerta_seguridad_critica,
    verificar_rate_limit_general,
    inspeccionar_payload_waf,
    registrar_log_acceso,
    obtener_puerto_disponible,
    obtener_ip_local,
    iniciar_tunel_cloudflare,
)
from app.routers import auth, usuarios, aprendiz, organizaciones, seguridad, videojuego, realtime, webhooks
from app.middlewares.multitenant import MultiTenantSecurityMiddleware

app = FastAPI(
    title="Consultoría EdTech - Centro de Comando Visual",
    description="SaaS modular para gestión de organizaciones, mentores, aprendices y auditoría en tiempo real",
    version="3.0.0",
)

# Configuración de CORS compatible con credenciales (Render + Local + Dominio Propio opcional CUSTOM_DOMAIN_URL)
ALLOWED_ORIGINS = [
    "https://consultoria-edtech.onrender.com",
    "https://consultoria-edtech-web.onrender.com",
    "https://consultoria-edtech-visual.onrender.com",
    "http://127.0.0.1:8000",
    "http://localhost:8000",
    "http://127.0.0.1:8080",
    "http://localhost:8080",
]

def _registrar_origen_personalizado(url_raw: str):
    u = (url_raw or "").strip().rstrip("/")
    if not u:
        return
    if not u.startswith(("http://", "https://")):
        u = f"https://{u}"
    if u not in ALLOWED_ORIGINS:
        ALLOWED_ORIGINS.append(u)
    # Incluir automáticamente variante con/sin www. para el dominio propio
    if u.startswith("https://www."):
        apex = "https://" + u[len("https://www."):]
        if apex not in ALLOWED_ORIGINS:
            ALLOWED_ORIGINS.append(apex)
    elif u.startswith("https://"):
        host = u[len("https://"):]
        if host.count(".") == 1 and not host.startswith("www."):
            www_u = f"https://www.{host}"
            if www_u not in ALLOWED_ORIGINS:
                ALLOWED_ORIGINS.append(www_u)

for _custom_dom in os.getenv("CUSTOM_DOMAIN_URL", "").split(","):
    _registrar_origen_personalizado(_custom_dom)

for _orig in os.getenv("CORS_ALLOWED_ORIGINS", "").split(","):
    _registrar_origen_personalizado(_orig)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"^https://consultoria-edtech([a-z0-9-]*)\.onrender\.com$|^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)
app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    MultiTenantSecurityMiddleware,
    jwt_secret_key=os.getenv("JWT_SECRET_KEY", "CONSULTORIA_EDTECH_SECRET_2026_PROD_KEY"),
    enforce_https=False,
)


def _sanitizar_mensaje_error(msg: str) -> str:
    """Elimina posibles credenciales o secretos antes de registrar en logs."""
    texto = str(msg or "")
    texto = re.sub(r"(?i)(pwd|password|pass|secret|api_key|token)\s*=\s*[^;,\s]+", r"\1=***", texto)
    return texto[:300]


def _clasificar_error_azure_publico(exc: Exception) -> str:
    """Devuelve un diagnóstico seguro sin exponer trazas ni cadenas ODBC internas."""
    msg = str(exc or "").lower()
    if "monthly free amount allowance" in msg or "paused for the remainder of the month" in msg:
        return "Azure SQL pausado por límite mensual gratuito"
    if "not allowed to access the server" in msg or "40615" in msg:
        return "Conexión bloqueada por regla de firewall de Azure SQL"
    if "login failed for user" in msg or "18456" in msg:
        return "Error de autenticación en Azure SQL"
    if "timeout" in msg or "hyt00" in msg or "40613" in msg:
        return "Timeout o activación en frío de Azure SQL Serverless"
    return "Sin conexión directa a Azure SQL (respaldo local activo)"


@app.exception_handler(HTTPException)
@app.exception_handler(core.HTTPException)
async def custom_http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "status": "error",
            "detail": str(exc.detail),
            "mensaje": str(exc.detail),
        },
    )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    error_id = secrets.token_hex(4)
    print(f">> [ERROR GLOBAL API] ref={error_id} {request.method} {request.url.path}: {type(exc).__name__}: {_sanitizar_mensaje_error(exc)}")
    return JSONResponse(
        status_code=500,
        content={
            "status": "error",
            "error_id": error_id,
            "detail": f"Error interno del servidor (ref: {error_id}).",
            "mensaje": f"Error interno del servidor (ref: {error_id}).",
        },
    )


@app.middleware("http")
async def security_and_waf_middleware(request: Request, call_next):
    # Modo abierto y estable: sin bloqueos de IP, sin lista blanca restrictiva, disponibilidad total
    if request.method == "OPTIONS":
        return await call_next(request)

    path = request.url.path
    client_ip = obtener_ip_cliente(request)

    start_time = time.time()
    response = await call_next(request)
    duracion_ms = round((time.time() - start_time) * 1000, 2)

    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

    # Sincronización forzada sin caché obsoleta para HTML, JS, CSS y API en Render y navegadores
    if path in ("/", "/index.html") or path.startswith("/api/") or path.endswith((".js", ".css", ".html")):
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"

    es_estatico = path.startswith("/static/") or path.endswith(
        (".css", ".js", ".png", ".jpg", ".jpeg", ".ico", ".svg", ".woff", ".woff2")
    )
    if not es_estatico and not path.startswith("/api/tiempo-real/pulso"):
        try:
            user_agent = request.headers.get("User-Agent", "")
            registrar_log_acceso(client_ip, request.method, path, response.status_code, duracion_ms, user_agent)
        except Exception:
            pass

    return response


_health_azure_cache = {"ts": 0.0, "ok": False, "msg": "Pendiente de verificación", "ms": None}
_health_azure_lock = threading.Lock()
HEALTH_AZURE_CACHE_TTL = 15.0


@app.get("/health", tags=["Salud & Conectividad"])
@app.get("/api/health", tags=["Salud & Conectividad"])
def health_check(deep: bool = False):
    """Verificación rápida no bloqueante de disponibilidad del servicio y conexión con Azure SQL."""
    t0 = time.time()
    azure_ok = False
    azure_msg = "Credenciales de Azure SQL no configuradas en variables de entorno"
    azure_ms = None

    if core.SERVER and core.DATABASE and core.USERNAME and core.PASSWORD and core.AZURE_CONN_STR:
        ahora = time.time()
        usar_cache = False
        with _health_azure_lock:
            if not deep and (ahora - _health_azure_cache["ts"]) < HEALTH_AZURE_CACHE_TTL and _health_azure_cache["ts"] > 0:
                azure_ok = _health_azure_cache["ok"]
                azure_msg = _health_azure_cache["msg"]
                azure_ms = _health_azure_cache["ms"]
                usar_cache = True

        if not usar_cache:
            t_az = time.time()
            probe_timeout = 15 if deep else 5
            try:
                conn_str_fast = re.sub(r"Connection Timeout=\d+", f"Connection Timeout={probe_timeout}", core.AZURE_CONN_STR)
                c_test = core.pyodbc.connect(conn_str_fast, timeout=probe_timeout, autocommit=True)
                try:
                    cur_test = c_test.cursor()
                    cur_test.execute("SELECT 1")
                    cur_test.fetchone()
                    cur_test.close()
                finally:
                    c_test.close()
                azure_ok = True
                azure_msg = "Conexión activa verificada en Azure SQL (SELECT 1)"
                azure_ms = round((time.time() - t_az) * 1000, 1)
            except Exception as e_az:
                azure_ok = False
                azure_msg = _clasificar_error_azure_publico(e_az)
                azure_ms = round((time.time() - t_az) * 1000, 1)
            with _health_azure_lock:
                _health_azure_cache.update({"ts": time.time(), "ok": azure_ok, "msg": azure_msg, "ms": azure_ms})

    local_ok = False
    try:
        chk = db.execute_query("SELECT 1 as ok", fetchone=True)
        local_ok = bool(chk and chk.get("ok") == 1)
    except Exception:
        local_ok = False

    return {
        "status": "ok" if (azure_ok or local_ok) else "degraded",
        "service": "Consultoria Education Technology API",
        "azure_sql": {
            "connected": azure_ok,
            "database": core.DATABASE or None,
            "latency_ms": azure_ms,
            "detail": azure_msg,
        },
        "local_engine_ok": local_ok,
        "response_ms": round((time.time() - t0) * 1000, 1),
    }


# Registro de Routers Modulares
app.include_router(auth.router)
app.include_router(usuarios.router)
app.include_router(aprendiz.router)
app.include_router(organizaciones.router)
app.include_router(seguridad.router)
app.include_router(videojuego.router)
app.include_router(realtime.router)
app.include_router(webhooks.router)

# Montaje de Frontend Estático
STATIC_DIR = os.path.join(BASE_DIR, "static")
if os.path.exists(STATIC_DIR):
    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.api_route("/", methods=["GET", "HEAD"])
def servir_interfaz():
    index_path = os.path.join(STATIC_DIR, "index.html")
    if os.path.exists(index_path):
        return FileResponse(
            index_path,
            headers={
                "Cache-Control": "no-cache, no-store, must-revalidate",
                "Pragma": "no-cache",
                "Expires": "0",
            },
        )
    return {"status": "running", "mensaje": "Interfaz disponible en /static"}


@app.api_route("/index.html", methods=["GET", "HEAD"])
def servir_index_directo():
    index_path = os.path.join(STATIC_DIR, "index.html")
    if os.path.exists(index_path):
        return FileResponse(
            index_path,
            headers={
                "Cache-Control": "no-cache, no-store, must-revalidate",
                "Pragma": "no-cache",
                "Expires": "0",
            },
        )
    return {"status": "error", "mensaje": "No se encontró index.html"}


if __name__ == "__main__":
    import uvicorn

    PUERTO = obtener_puerto_disponible(8080)
    core.PUERTO_ACTUAL = PUERTO
    ip_lan = obtener_ip_local()

    if not os.getenv("RENDER"):
        iniciar_tunel_cloudflare(PUERTO)

    print("\n" + "=" * 65)
    print(">>> CENTRO DE COMANDO VISUAL - CONSULTORIA EDTECH v3.0 (MODULAR)")
    print("=" * 65)
    print(f">> Acceso Local:      http://localhost:{PUERTO}")
    print(f">> Acceso Red Wi-Fi:  http://{ip_lan}:{PUERTO}")
    print(f">> Modo Base Datos:   {'Azure SQL' if db.use_azure else 'Motor Resiliente Activo'}")
    print("=" * 65 + "\n")

    def abrir_navegador():
        time.sleep(1.2)
        webbrowser.open(f"http://localhost:{PUERTO}")

    threading.Thread(target=abrir_navegador, daemon=True).start()
    uvicorn.run(app, host="0.0.0.0", port=PUERTO, reload=False)
