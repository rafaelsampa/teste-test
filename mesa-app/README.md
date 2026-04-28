# Mesa App — Sistema de Autoatendimento

MVP de autoatendimento para mesas de restaurante.

## Pré-requisitos
- Python 3.10+

## Instalação & Execução

```bash
# 1. Instale as dependências
pip install -r requirements.txt

# 2. Inicie o servidor (na raiz do projeto)
python main.py
# ou:
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# 3. Acesse no navegador
http://localhost:8000
http://localhost:8000?mesa=3   # Trocar o número da mesa
```

## Rotas da API

| Método | Rota                           | Descrição                       |
|--------|--------------------------------|---------------------------------|
| GET    | /api/cardapio                  | Lista produtos disponíveis      |
| POST   | /api/pedidos                   | Cria novo pedido                |
| GET    | /api/pedidos/{id}/status       | Status do pedido                |
| POST   | /api/mesas/{id}/suporte        | Chama garçom ou gerente         |
| POST   | /api/pedidos/{id}/pagar        | Aprova pagamento (mock)         |
| GET    | /docs                          | Swagger UI (FastAPI)            |

## Estrutura

```
mesa-app/
├── main.py            # FastAPI app (serve API + frontend estático)
├── requirements.txt
├── backend/
│   ├── database.py    # SQLite + SQLAlchemy setup
│   ├── models.py      # Modelos ORM
│   └── services.py    # Lógica de negócio
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
└── tests/             # Vazios — para preenchimento pelo QA
    ├── conftest.py
    ├── unit/
    ├── integration/
    └── e2e/
```

## Mesa via URL
Adicione `?mesa=N` na URL para simular diferentes mesas:
- `http://localhost:8000?mesa=1`
- `http://localhost:8000?mesa=7`
