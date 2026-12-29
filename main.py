"""Alias de entrada estándar FastAPI (`uvicorn main:app` / `uvicorn app_visual:app`).
En Render (Dockerfile y Procfile) el entrypoint canónico es `uvicorn app_visual:app`.
"""
import os
from app_visual import app

__all__ = ["app"]


if __name__ == "__main__":
    import uvicorn

    puerto = int(os.getenv("PORT", "8080"))
    uvicorn.run(app, host="0.0.0.0", port=puerto, reload=False)
