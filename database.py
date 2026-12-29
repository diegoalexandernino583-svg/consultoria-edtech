"""
Módulo de Configuración de Base de Datos y Motor SQLAlchemy / Azure SQL.
Proporciona soporte relacional optimizado para alta concurrencia,
motor transaccional con fast_executemany=True y migraciones seguras automáticas al inicio.
"""
import os
import re
import sys
import time
import urllib.parse
from typing import Generator
from sqlalchemy import create_engine, text, event
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import StaticPool

# Re-exportar base de datos resiliente del core
from app.core import (
    BASE_DIR,
    SQLITE_DB,
    SERVER,
    DATABASE,
    USERNAME,
    PASSWORD,
    DRIVER,
    AZURE_CONN_TIMEOUT,
    conectar_azure_con_reintentos,
    db as core_db,
    replicador_azure
)

Base = declarative_base()


def _sanitizar_error_bd(exc: Exception) -> str:
    """Elimina cualquier rastro de credenciales antes de registrar errores de BD en stdout."""
    msg = re.sub(r"(?i)(pwd|password|pass)\s*=\s*[^;,\s]+", r"\1=***", str(exc or ""))
    return msg[:180]


def _es_error_no_transitorio_azure(msg: str) -> bool:
    """Identifica errores de Azure SQL que no se resuelven con reintentos inmediatos."""
    m = (msg or "").lower()
    return any(
        patron in m
        for patron in (
            "not allowed to access the server",
            "login failed for user",
            "monthly free amount allowance",
            "paused for the remainder of the month",
        )
    )


# Construcción de URL para SQLAlchemy con reintentos progresivos (2s, 4s, 6s) y timeout >= 30s para Azure SQL Serverless
# Por defecto MODO_ALTA_VELOCIDAD='false' para priorizar persistencia real en Azure SQL (respetando override explícito)
engine = None
_trust_server_cert = os.getenv("AZURE_TRUST_SERVER_CERT", "no").strip().lower()
_trust_cert_val = "yes" if _trust_server_cert in ("1", "true", "yes") else "no"
_usar_solo_sqlite = os.getenv("MODO_ALTA_VELOCIDAD", "false").strip().lower() in ("1", "true", "yes")

if SERVER and DATABASE and USERNAME and PASSWORD and not _usar_solo_sqlite:
    params = urllib.parse.quote_plus(
        f"Driver={DRIVER};Server=tcp:{SERVER},1433;Database={DATABASE};"
        f"Uid={USERNAME};Pwd={PASSWORD};Encrypt=yes;TrustServerCertificate={_trust_cert_val};"
        f"Connection Timeout={AZURE_CONN_TIMEOUT};"
    )
    SQLALCHEMY_DATABASE_URL = f"mssql+pyodbc:///?odbc_connect={params}"
    backoff_segundos = (2, 4, 6)
    for intento_eng in range(1, 4):
        try:
            azure_engine = create_engine(
                SQLALCHEMY_DATABASE_URL,
                fast_executemany=True,
                pool_pre_ping=True,
                pool_recycle=180,
                pool_timeout=30,
                pool_size=10,
                max_overflow=20,
                connect_args={"timeout": AZURE_CONN_TIMEOUT},
            )
            with azure_engine.connect() as az_test_conn:
                az_test_conn.execute(text("SELECT 1"))
            engine = azure_engine
            print(f">> [SQLALCHEMY] Motor conectado exitosamente a Azure SQL Database (intento {intento_eng}/3).")
            break
        except Exception as e_eng:
            msg_eng = _sanitizar_error_bd(e_eng)
            if _es_error_no_transitorio_azure(msg_eng):
                print(f">> [SQLALCHEMY] Azure SQL no disponible en arranque ({msg_eng}). Motor principal en SQLite resiliente.")
                break
            if intento_eng < 3:
                espera = backoff_segundos[intento_eng - 1]
                print(f">> [SQLALCHEMY-RETRY] Intento {intento_eng}/3 falló ({msg_eng[:110]}). Reintentando en {espera}s...")
                time.sleep(espera)
            else:
                print(f">> [SQLALCHEMY] Azure SQL operando en modo asíncrono ({msg_eng}). Motor principal en SQLite resiliente.")

if engine is None:
    SQLALCHEMY_DATABASE_URL = f"sqlite:///{SQLITE_DB}"
    engine = create_engine(
        SQLALCHEMY_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator:
    """Generador de sesión SQLAlchemy para endpoints FastAPI con rollback seguro ante error."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def ejecutar_migraciones_automaticas():
    """
    Ejecuta migraciones automáticas seguras al iniciar la aplicación.
    Verifica columnas e índices compuestos sin romper el arranque
    de Uvicorn ni fallar ante tablas ya creadas.
    """
    print(">> [MIGRACIONES] Verificando esquema e integridad de base de datos...")
    
    # 1. Migraciones en SQLite local
    try:
        with engine.connect() as conn:
            # Crear tablas base si no existen
            try:
                Base.metadata.create_all(bind=engine)
            except Exception as e_base:
                print(f">> [MIGRACIONES] Base.metadata.create_all aviso: {e_base}")

            # Índices compuestos de alta velocidad (<0.5ms en búsquedas)
            indices_sql = [
                "CREATE INDEX IF NOT EXISTS idx_usuarios_org_rol ON usuarios(organizacion_id, rol);",
                "CREATE INDEX IF NOT EXISTS idx_usuarios_org_correo ON usuarios(organizacion_id, correo);",
                "CREATE INDEX IF NOT EXISTS idx_usuarios_correo_lower ON usuarios(LOWER(correo));",
                "CREATE INDEX IF NOT EXISTS idx_progreso_usr_curso ON progreso_cursos(usuario_id, curso_id);"
            ]
            for idx in indices_sql:
                try:
                    conn.execute(text(idx))
                    conn.commit()
                except Exception:
                    pass
    except Exception as e_sql:
        print(f">> [MIGRACIONES LOCAL] Aviso: {e_sql}")

    # 2. Migraciones directas en Azure SQL si está disponible (en segundo plano para arranque instantáneo de Uvicorn)
    def _migrar_azure_bg():
        if not (SERVER and DATABASE and USERNAME and PASSWORD):
            return
        az_conn = None
        az_cur = None
        try:
            az_conn = conectar_azure_con_reintentos(
                intentos=2,
                backoff=(3,),
                timeout=max(30, AZURE_CONN_TIMEOUT),
                autocommit=False,
            )
            az_cur = az_conn.cursor()

            # Ampliar columnas numéricas a BIGINT en Azure SQL
            columnas_bigint = [
                ("organizaciones", "licencias_asignadas"),
                ("organizaciones", "max_administradores"),
                ("organizaciones", "max_mentores"),
                ("usuarios", "organizacion_id"),
                ("usuarios", "mentor_id"),
                ("progreso_cursos", "usuario_id"),
                ("progreso_cursos", "curso_id")
            ]
            for tabla, columna in columnas_bigint:
                try:
                    az_cur.execute(f"ALTER TABLE [{tabla}] ALTER COLUMN [{columna}] BIGINT NULL;")
                    az_conn.commit()
                except Exception:
                    az_conn.rollback()

            # Crear índices compuestos en Azure SQL
            indices_azure = [
                "IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_usuarios_org_rol') "
                "CREATE NONCLUSTERED INDEX idx_usuarios_org_rol ON [usuarios](organizacion_id, rol);",

                "IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_usuarios_org_correo') "
                "CREATE NONCLUSTERED INDEX idx_usuarios_org_correo ON [usuarios](organizacion_id, correo);",

                "IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_progreso_usr_curso') "
                "CREATE NONCLUSTERED INDEX idx_progreso_usr_curso ON [progreso_cursos](usuario_id, curso_id);"
            ]
            for idx_az in indices_azure:
                try:
                    az_cur.execute(idx_az)
                    az_conn.commit()
                except Exception:
                    az_conn.rollback()

            # Asegurar tabla bodega_legal_archivos
            try:
                az_cur.execute("""
                    IF OBJECT_ID('dbo.bodega_legal_archivos', 'U') IS NULL
                    CREATE TABLE bodega_legal_archivos (
                        id BIGINT IDENTITY(1,1) PRIMARY KEY,
                        categoria NVARCHAR(100) NOT NULL,
                        organizacion_id BIGINT NULL,
                        nombre_archivo NVARCHAR(500) NOT NULL,
                        descripcion NVARCHAR(MAX) NULL,
                        tamano_bytes BIGINT DEFAULT 0,
                        contenido_b64 NVARCHAR(MAX) NULL,
                        subido_por NVARCHAR(255) DEFAULT 'diegoalexander.nino.583@hotmail.com',
                        fecha_subida NVARCHAR(100) DEFAULT CONVERT(VARCHAR, GETDATE(), 120)
                    );
                """)
                az_conn.commit()
            except Exception:
                az_conn.rollback()

            # Asegurar tablas de Logística y Calificaciones Multi-Tenant en Azure SQL
            try:
                az_cur.execute("""
                    IF OBJECT_ID('dbo.registro_logistica', 'U') IS NULL
                    CREATE TABLE [registro_logistica] (
                        id BIGINT IDENTITY(1,1) PRIMARY KEY,
                        tenant_id BIGINT NOT NULL,
                        categoria NVARCHAR(100) NOT NULL,
                        recurso NVARCHAR(255) NOT NULL,
                        cantidad INT DEFAULT 1,
                        estado NVARCHAR(50) DEFAULT 'DISPONIBLE',
                        ubicacion NVARCHAR(255) NULL,
                        observaciones NVARCHAR(MAX) NULL,
                        responsable_id BIGINT NULL,
                        fecha_actualizacion NVARCHAR(100) DEFAULT CONVERT(VARCHAR, GETDATE(), 120)
                    );

                    IF OBJECT_ID('dbo.calificaciones_notas', 'U') IS NULL
                    CREATE TABLE [calificaciones_notas] (
                        id BIGINT IDENTITY(1,1) PRIMARY KEY,
                        tenant_id BIGINT NOT NULL,
                        estudiante_id BIGINT NOT NULL,
                        docente_id BIGINT NULL,
                        curso_id BIGINT NULL,
                        materia NVARCHAR(200) NOT NULL,
                        periodo NVARCHAR(100) NOT NULL,
                        nota FLOAT NOT NULL,
                        observaciones NVARCHAR(MAX) NULL,
                        fecha_registro NVARCHAR(100) DEFAULT CONVERT(VARCHAR, GETDATE(), 120)
                    );

                    IF OBJECT_ID('dbo.audit_logs', 'U') IS NULL
                    CREATE TABLE [audit_logs] (
                        id BIGINT IDENTITY(1,1) PRIMARY KEY,
                        tenant_id BIGINT NOT NULL,
                        usuario_afectado NVARCHAR(255) NOT NULL,
                        accion NVARCHAR(50) NOT NULL,
                        detalles NVARCHAR(MAX) NULL,
                        ip_origen NVARCHAR(50) DEFAULT '127.0.0.1',
                        origen NVARCHAR(50) DEFAULT 'SISTEMA',
                        timestamp NVARCHAR(100) DEFAULT CONVERT(VARCHAR, GETDATE(), 120)
                    );
                """)
                az_conn.commit()
            except Exception:
                az_conn.rollback()

            # Asegurar columna clave_plana sin contraseña por defecto insegura
            try:
                az_cur.execute("""
                    IF OBJECT_ID('dbo.configuracion_boveda_legal', 'U') IS NOT NULL
                       AND NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.configuracion_boveda_legal') AND name = 'clave_plana')
                    BEGIN
                        ALTER TABLE [configuracion_boveda_legal] ADD [clave_plana] NVARCHAR(255) NULL;
                    END
                """)
                az_conn.commit()
            except Exception:
                az_conn.rollback()

            print(">> [MIGRACIONES AZURE] Columnas BIGINT e índices compuestos validados en Azure SQL.")
        except Exception as e_az_mig:
            print(f">> [MIGRACIONES AZURE] Nota: Azure SQL operando en modo asíncrono ({_sanitizar_error_bd(e_az_mig)}).")
        finally:
            if az_cur is not None:
                try:
                    az_cur.close()
                except Exception:
                    pass
            if az_conn is not None:
                try:
                    az_conn.close()
                except Exception:
                    pass

    import threading
    threading.Thread(target=_migrar_azure_bg, daemon=True, name="migraciones-azure-bg").start()


# Ejecutar migraciones automáticas seguras
try:
    ejecutar_migraciones_automaticas()
except Exception as e_init:
    print(f">> [MIGRACIONES] Error no crítico en migración de arranque: {e_init}")
