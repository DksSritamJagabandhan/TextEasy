from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import grammar, translate


app = FastAPI(
    title="TextEasy API",
    description="Grammar, spelling correction and translation API",
    version="1.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


app.include_router(grammar.router)
app.include_router(translate.router)


@app.get("/")
def root():
    return {
        "message": "TextEasy API is running"
    }