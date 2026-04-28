import sys
import os

# Permite importar backend.* a partir da raiz do projeto
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI, HTTPException, Depends
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional
import uvicorn

from backend.database import engine, get_db, Base
from backend import models, services

# Cria tabelas
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Mesa App API", version="1.0.0")


# ── Pydantic Schemas ──────────────────────────────────────────────────────────

class ProdutoOut(BaseModel):
    id: int
    nome: str
    descricao: Optional[str]
    preco: float
    categoria: Optional[str]

    class Config:
        from_attributes = True


class ItemPedidoIn(BaseModel):
    produto_id: int
    quantidade: int
    observacao: Optional[str] = ""


class ItemPedidoOut(BaseModel):
    id: int
    produto_id: int
    quantidade: int
    observacao: Optional[str]
    preco_unitario: float

    class Config:
        from_attributes = True


class PedidoIn(BaseModel):
    mesa_id: int
    itens: List[ItemPedidoIn]


class PedidoOut(BaseModel):
    id: int
    mesa_id: int
    status: str
    subtotal: float
    itens: List[ItemPedidoOut] = []

    class Config:
        from_attributes = True


class StatusOut(BaseModel):
    id: int
    status: str
    subtotal: float


class SuporteIn(BaseModel):
    tipo: str  # garcom | gerente


class SuporteOut(BaseModel):
    id: int
    mesa_id: int
    tipo: str
    atendida: int

    class Config:
        from_attributes = True


class PagamentoOut(BaseModel):
    id: int
    status: str
    subtotal: float
    aprovado: bool


# ── Rotas API ─────────────────────────────────────────────────────────────────

@app.get("/api/cardapio", response_model=List[ProdutoOut])
def listar_cardapio(db: Session = Depends(get_db)):
    services.seed_cardapio(db)
    return services.listar_cardapio(db)


@app.post("/api/pedidos", response_model=PedidoOut, status_code=201)
def criar_pedido(pedido_in: PedidoIn, db: Session = Depends(get_db)):
    try:
        pedido = services.criar_pedido(
            db,
            mesa_id=pedido_in.mesa_id,
            itens_data=[i.dict() for i in pedido_in.itens],
        )
        return pedido
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/pedidos/{pedido_id}/status", response_model=StatusOut)
def obter_status(pedido_id: int, db: Session = Depends(get_db)):
    pedido = services.obter_status_pedido(db, pedido_id)
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    return StatusOut(id=pedido.id, status=pedido.status, subtotal=pedido.subtotal)


@app.post("/api/mesas/{mesa_id}/suporte", response_model=SuporteOut, status_code=201)
def chamar_suporte(mesa_id: int, suporte_in: SuporteIn, db: Session = Depends(get_db)):
    if suporte_in.tipo not in ("garcom", "gerente"):
        raise HTTPException(status_code=400, detail="tipo deve ser 'garcom' ou 'gerente'")
    return services.registrar_suporte(db, mesa_id, suporte_in.tipo)


@app.post("/api/pedidos/{pedido_id}/pagar", response_model=PagamentoOut)
def pagar_pedido(pedido_id: int, db: Session = Depends(get_db)):
    pedido = services.pagar_pedido(db, pedido_id)
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    return PagamentoOut(
        id=pedido.id,
        status=pedido.status,
        subtotal=pedido.subtotal,
        aprovado=True,
    )


# ── Frontend (Static Files) ───────────────────────────────────────────────────

frontend_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frontend")

app.mount("/static", StaticFiles(directory=frontend_path), name="static")


@app.get("/", include_in_schema=False)
def serve_index():
    return FileResponse(os.path.join(frontend_path, "index.html"))


# ── Entrypoint ────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
