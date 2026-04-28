from sqlalchemy.orm import Session
from backend import models
from typing import List, Optional


# ── Cardápio ──────────────────────────────────────────────────────────────────

def listar_cardapio(db: Session) -> List[models.Produto]:
    return db.query(models.Produto).filter(models.Produto.disponivel == 1).all()


def seed_cardapio(db: Session):
    """Popula o cardápio com dados de exemplo se estiver vazio."""
    if db.query(models.Produto).count() > 0:
        return
    produtos = [
        models.Produto(nome="X-Burguer", descricao="Hambúrguer artesanal com queijo e alface", preco=28.90, categoria="Lanches"),
        models.Produto(nome="X-Bacon", descricao="Hambúrguer com bacon crocante e cheddar", preco=34.90, categoria="Lanches"),
        models.Produto(nome="Batata Frita P", descricao="Porção pequena de batata frita crocante", preco=16.90, categoria="Acompanhamentos"),
        models.Produto(nome="Batata Frita G", descricao="Porção grande de batata frita crocante", preco=24.90, categoria="Acompanhamentos"),
        models.Produto(nome="Refrigerante Lata", descricao="Coca-Cola, Guaraná ou Sprite", preco=8.00, categoria="Bebidas"),
        models.Produto(nome="Suco Natural", descricao="Laranja, Maracujá ou Abacaxi", preco=12.00, categoria="Bebidas"),
        models.Produto(nome="Água Mineral", descricao="500ml com ou sem gás", preco=5.00, categoria="Bebidas"),
        models.Produto(nome="Frango Grelhado", descricao="Peito de frango grelhado com legumes", preco=32.90, categoria="Pratos"),
        models.Produto(nome="Salada Caesar", descricao="Alface, croutons, parmesão e molho caesar", preco=22.90, categoria="Saladas"),
        models.Produto(nome="Sorvete 2 Bolas", descricao="Escolha 2 sabores", preco=14.90, categoria="Sobremesas"),
    ]
    db.add_all(produtos)
    db.commit()


# ── Pedidos ───────────────────────────────────────────────────────────────────

def criar_pedido(db: Session, mesa_id: int, itens_data: list) -> models.Pedido:
    pedido = models.Pedido(mesa_id=mesa_id, status="CRIADO")
    db.add(pedido)
    db.flush()

    subtotal = 0.0
    for item in itens_data:
        produto = db.query(models.Produto).filter(models.Produto.id == item["produto_id"]).first()
        if not produto:
            raise ValueError(f"Produto {item['produto_id']} não encontrado")
        item_pedido = models.ItemPedido(
            pedido_id=pedido.id,
            produto_id=produto.id,
            quantidade=item["quantidade"],
            observacao=item.get("observacao", ""),
            preco_unitario=produto.preco,
        )
        subtotal += produto.preco * item["quantidade"]
        db.add(item_pedido)

    pedido.subtotal = subtotal
    db.commit()
    db.refresh(pedido)
    return pedido


def obter_status_pedido(db: Session, pedido_id: int) -> Optional[models.Pedido]:
    return db.query(models.Pedido).filter(models.Pedido.id == pedido_id).first()


def pagar_pedido(db: Session, pedido_id: int) -> Optional[models.Pedido]:
    pedido = db.query(models.Pedido).filter(models.Pedido.id == pedido_id).first()
    if not pedido:
        return None
    pedido.status = "FINALIZADO"
    db.commit()
    db.refresh(pedido)
    return pedido


# ── Suporte ───────────────────────────────────────────────────────────────────

def registrar_suporte(db: Session, mesa_id: int, tipo: str) -> models.SolicitacaoSuporte:
    solicitacao = models.SolicitacaoSuporte(mesa_id=mesa_id, tipo=tipo)
    db.add(solicitacao)
    db.commit()
    db.refresh(solicitacao)
    return solicitacao
