
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import engine, Base
from .seed import seed_database

from .routes import (
    auth_routes,
    user_routes,
    payment_routes,
    admin_routes,
    message_routes,
    report_routes,
    setting_routes,
    savings_routes,
    loan_routes,
    storage_routes,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables and seed database
    Base.metadata.create_all(bind=engine)
    seed_database()
    yield


app = FastAPI(
    title="Family Wallet / குடும்ப பணப்பை",
    description="Professional, Bilingual Management API for Family Self-Help Organizations",
    version="2.0.0",
    lifespan=lifespan
)


# Enable CORS for frontend development and production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Include existing routers
app.include_router(auth_routes.router)
app.include_router(user_routes.router)
app.include_router(payment_routes.router)
app.include_router(admin_routes.router)
app.include_router(message_routes.router)
app.include_router(report_routes.router)
app.include_router(setting_routes.router)
app.include_router(savings_routes.router)
app.include_router(loan_routes.router)

# Personal Storage Router
app.include_router(storage_routes.router)


@app.get("/")
def root():
    return {
        "app": "Family Wallet / குடும்ப பணப்பை",
        "status": "online",
        "version": "2.0.0",
        "docs": "/docs"
    }
