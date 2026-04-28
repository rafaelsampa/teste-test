from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from backend.database import Base


class Produto(Base):
    __tablename__ = "produtos"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String, nullable=False)
    descricao = Column(Text, nullable=True)
    preco = Column(Float, nullable=False)
    categoria = Column(String, nullable=True)
    disponivel = Column(Integer, default=1)  # 1=True, 0=False


class Pedido(Base):
    __tablename__ = "pedidos"

    id = Column(Integer, primary_key=True, index=True)
    mesa_id = Column(Integer, nullable=False)
    status = Column(String, default="CRIADO")  # CRIADO, PREPARANDO, PRONTO, A CAMINHO, FINALIZADO
    subtotal = Column(Float, default=0.0)
    criado_em = Column(DateTime, default=datetime.utcnow)
    atualizado_em = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    itens = relationship("ItemPedido", back_populates="pedido")


class ItemPedido(Base):
    __tablename__ = "itens_pedido"

    id = Column(Integer, primary_key=True, index=True)
    pedido_id = Column(Integer, ForeignKey("pedidos.id"), nullable=False)
    produto_id = Column(Integer, ForeignKey("produtos.id"), nullable=False)
    quantidade = Column(Integer, nullable=False)
    observacao = Column(Text, nullable=True)
    preco_unitario = Column(Float, nullable=False)

    pedido = relationship("Pedido", back_populates="itens")
    produto = relationship("Produto")


class SolicitacaoSuporte(Base):
    __tablename__ = "solicitacoes_suporte"

    id = Column(Integer, primary_key=True, index=True)
    mesa_id = Column(Integer, nullable=False)
    tipo = Column(String, nullable=False)  # garcom | gerente
    atendida = Column(Integer, default=0)
    criado_em = Column(DateTime, default=datetime.utcnow)
