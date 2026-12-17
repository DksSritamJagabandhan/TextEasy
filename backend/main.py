# from fastapi import FastAPI
# from fastapi.middleware.cors import CORSMiddleware

# from routers import grammar, translate


# app = FastAPI(
#     title="TextEasy API",
#     description="Grammar, spelling correction and translation API",
#     version="1.0.0"
# )


# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=["*"],
#     allow_credentials=True,
#     allow_methods=["*"],
#     allow_headers=["*"]
# )


# app.include_router(grammar.router)
# app.include_router(translate.router)


# @app.get("/")
# def root():
#     return {
#         "message": "TextEasy API is running"
#     }


from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import grammar, translate, communication

app = FastAPI(
    title="TextEasy API",
    description="Grammar, translation and AI communication assistant API",
    version="1.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Existing features: keep these routers enabled.
app.include_router(grammar.router)
app.include_router(translate.router)

# New TextEasy communication tools.
app.include_router(communication.router)


@app.get("/")
def root():
    return {
        "message": "TextEasy API is running",
        "version": "1.1.0",
        "features": [
            "grammar",
            "translation",
            "email_generator",
            "message_writer",
            "daily_work_update",
            "professional_rewriter",
            "structured_text",
            "what_should_i_say"
        ]
    }
