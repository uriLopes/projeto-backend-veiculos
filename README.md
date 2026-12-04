# API REST de Gerenciamento de Veículos — Etapa 2 (Autenticação e Proteção de Rotas)

> **Trabalho Individual — Etapa 2 (Continuação da API REST de Gerenciamento de Veículos)**  
> **Instituição:** FAETERJ Barra Mansa  
> **Disciplina:** Programação Cliente/Servidor  
> **Professor:** Henrique Barbosa  
> **Aluno:** Iury Lopes  

---

## 1. Objetivo do Projeto

Nesta segunda etapa, a API REST de gerenciamento de veículos foi evoluída para garantir segurança e controle de acesso nas operações de escrita:

- **Cadastro de usuários (`POST /usuarios`)** com hash de senha seguro utilizando `bcrypt` (`bcrypt.hash(senha, 10)`).
- **Autenticação (`POST /login`)** validando senha via `bcrypt.compare` e emitindo token JWT (`jsonwebtoken`) com payload contendo `id`, `nome` e `level`, assinado com segredo em variável de ambiente (`JWT_SECRET`) e expiração configurável (`JWT_EXPIRES_IN`).
- **Middleware de proteção (`src/middlewares/auth.js`)** validando o cabeçalho `Authorization: Bearer <token>` via `jwt.verify` e protegendo apenas as rotas de escrita (`POST`, `PUT` e `DELETE` em `/veiculos`).
- **Consultas públicas (`GET /veiculos` e `GET /veiculos/:id`)**, `/usuarios` e `/login` permanecem acessíveis sem token.

---

## 2. Tecnologias Utilizadas

| Tecnologia | Finalidade |
|---|---|
| **Node.js** | Ambiente de execução JavaScript no servidor |
| **Express** | Framework HTTP, rotas e middlewares |
| **Knex.js** | Query builder SQL e migrations |
| **PostgreSQL (Neon)** | Banco de dados relacional em nuvem |
| **pg** | Driver PostgreSQL para Node.js |
| **bcrypt** | Geração de hash (`saltRounds = 10`) e comparação segura de senhas |
| **jsonwebtoken** | Assinatura (`jwt.sign`) e verificação (`jwt.verify`) de tokens JWT |
| **dotenv** | Gerenciamento de variáveis de ambiente (`.env`) |
| **cors** | Habilitação de requisições Cross-Origin Resource Sharing |
| **nodemon** | Auto-reload em ambiente de desenvolvimento |

---

## 3. Estrutura de Pastas do Projeto

```text
projeto-backend-veiculos/
├── src/
│   ├── controllers/
│   │   ├── veiculoController.js    # CRUD de veículos
│   │   └── usuarioController.js    # createUser (POST /usuarios) e authUser (POST /login)
│   ├── middlewares/
│   │   └── auth.js                 # Middleware JWT (Authorization: Bearer <token>)
│   ├── database/
│   │   ├── migrations/
│   │   │   └── 20261204_create_usuarios.js
│   │   └── db.js                   # Instância do Knex
│   └── routes.js                   # Mapeamento das rotas públicas e protegidas
├── .env                            # Variáveis reais (ignorado no Git)
├── .env.example                    # Modelo público sem segredos
├── .gitignore                      # Ignora .env e node_modules
├── knexfile.js                     # Configuração Knex + SSL + migrations
├── package.json                    # Dependências e scripts
├── server.js                       # Inicialização do servidor Express
├── test.js                         # Suíte automatizada de testes (auth + CRUD)
└── README.md                       # Documentação completa e guia de testes
```

---

## 4. Banco de Dados

### 4.1 Tabela `usuarios`

```sql
CREATE TABLE usuarios (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha VARCHAR(100) NOT NULL,
  level INT NOT NULL DEFAULT 1
);
```

- A coluna `senha` armazena exclusivamente o hash de 60 caracteres gerado pelo `bcrypt`.
- `level`: `1` = usuário comum (padrão), `2` = administrador.

### 4.2 Tabela `veiculos` (Etapa 1)

```sql
CREATE TABLE veiculos (
  id SERIAL PRIMARY KEY,
  modelo VARCHAR(100) NOT NULL,
  tipo_propulsao tipo_propulsao_enum NOT NULL,
  ano_modelo SMALLINT NOT NULL,
  autonomia_km INT,
  capacidade_bateria_kwh DECIMAL(6,2),
  preco_base DECIMAL(10,2) NOT NULL,
  status_producao status_producao_enum NOT NULL DEFAULT 'em_producao'
);
```

---

## 5. Especificação das Rotas da API (Públicas e Protegidas)

| Método | Rota | Descrição | Acesso | Status Sucesso | Status Erro |
|---|---|---|---|---|---|
| `POST` | `/usuarios` | Cadastra um usuário com senha criptografada (`bcrypt`) | **Público** | `201 Created` | `400`, `409`, `500` |
| `POST` | `/login` | Valida e-mail e senha e devolve token JWT | **Público** | `200 OK` | `400`, `401`, `500` |
| `GET` | `/veiculos` | Lista todos os veículos cadastrados | **Público** | `200 OK` | `500` |
| `GET` | `/veiculos/:id` | Retorna um veículo específico pelo ID | **Público** | `200 OK` | `400`, `404`, `500` |
| `POST` | `/veiculos` | Cadastra um novo veículo | **Protegido (JWT)** | `201 Created` | `400`, `401`, `500` |
| `PUT` | `/veiculos/:id` | Atualiza os dados de um veículo existente | **Protegido (JWT)** | `200 OK` | `400`, `401`, `404`, `500` |
| `DELETE` | `/veiculos/:id` | Remove um veículo pelo ID | **Protegido (JWT)** | `200 OK` | `400`, `401`, `404`, `500` |

---

## 6. Como Configurar e Executar

### Pré-requisitos
- Node.js v18 ou superior
- Banco PostgreSQL (ex.: Neon) acessível via `DATABASE_URL`

### Passo a passo

1. **Clonar o repositório e acessar a pasta:**
   ```bash
   git clone https://github.com/uriLopes/projeto-backend-veiculos.git
   cd projeto-backend-veiculos
   ```

2. **Instalar as dependências:**
   ```bash
   npm install
   ```

3. **Configurar as variáveis de ambiente:**
   Copie `.env.example` para `.env` e preencha com os valores reais (o `.env` está protegido no `.gitignore`):
   ```env
   DATABASE_URL='postgresql://usuario:senha@host/banco?sslmode=require'
   JWT_SECRET=coloque_aqui_um_segredo_longo_e_aleatorio
   JWT_EXPIRES_IN=1h
   PORT=3000
   ```

4. **Executar as migrations do Knex (cria a tabela `usuarios` caso não exista):**
   ```bash
   npx knex migrate:latest
   ```

5. **Iniciar o servidor:**
   ```bash
   # Produção
   npm start

   # Desenvolvimento (nodemon)
   npm run dev
   ```
   A API iniciará em `http://localhost:3000`.

---

## 7. Documentação dos Testes

### 7.1 Execução Automatizada (`npm test`)

O arquivo `test.js` valida todo o fluxo de autenticação, criptografia, middleware JWT e CRUD de veículos contra o PostgreSQL:

```bash
npm test
```

Cenários validados na suíte (18 asserções):
1. `POST /usuarios` rejeita senha menor que 6 caracteres (`400`) e campos obrigatórios ausentes (`400`).
2. `POST /usuarios` cadastra usuário (`201`) com `level = 1` padrão, sem retornar `senha`, e grava hash `bcrypt` no banco.
3. `POST /usuarios` rejeita e-mail duplicado (`409`).
4. `POST /login` rejeita corpo sem e-mail ou senha (`400`).
5. `POST /login` retorna `401` com a mesma mensagem `"Credenciais inválidas"` tanto para e-mail inexistente quanto para senha incorreta.
6. `POST /login` retorna `200` com JWT válido contendo `id`, `nome`, `level` e expiração (`exp`).
7. `GET /veiculos` e `GET /veiculos/:id` funcionam publicamente sem cabeçalho `Authorization` (`200`).
8. `POST`, `PUT` e `DELETE` em `/veiculos` sem token ou fora do formato `Bearer <token>` retornam `401` `"Token não informado"`.
9. `POST /veiculos` com token inválido/adulterado ou token expirado retorna `401` `"Token inválido ou expirado"`.
10. `POST`, `PUT` e `DELETE` em `/veiculos` com `Authorization: Bearer <token>` válido executam com sucesso (`201` / `200`).

### 7.2 Exemplos de Requisições via cURL

#### 1. Cadastrar Usuário (`POST /usuarios` — Público)
```bash
curl -X POST http://localhost:3000/usuarios \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "Maria Silva",
    "email": "maria@email.com",
    "senha": "123456"
  }'
```
**Resposta (`201 Created`):**
```json
{
  "id": 1,
  "nome": "Maria Silva",
  "email": "maria@email.com",
  "level": 1
}
```

#### 2. Realizar Login (`POST /login` — Público)
```bash
curl -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "maria@email.com",
    "senha": "123456"
  }'
```
**Resposta (`200 OK`):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "mensagem": "Autenticação realizada com sucesso"
}
```

#### 3. Acessar Rota Protegida Sem Token (`401 Unauthorized`)
```bash
curl -X POST http://localhost:3000/veiculos \
  -H "Content-Type: application/json" \
  -d '{ "modelo": "Pulse Bio-Hybrid", "tipo_propulsao": "hibrido", "ano_modelo": 2026, "preco_base": 149990 }'
```
**Resposta (`401 Unauthorized`):**
```json
{
  "erro": "Token não informado"
}
```

#### 4. Cadastrar, Atualizar e Remover Veículo Com Token (`POST` / `PUT` / `DELETE` — Protegido)
```bash
# Cadastrar (201)
curl -X POST http://localhost:3000/veiculos \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer SEU_TOKEN_JWT" \
  -d '{
    "modelo": "Pulse Bio-Hybrid Audace",
    "tipo_propulsao": "hibrido",
    "ano_modelo": 2026,
    "autonomia_km": 680,
    "capacidade_bateria_kwh": 1.2,
    "preco_base": 125990.00
  }'

# Atualizar (200)
curl -X PUT http://localhost:3000/veiculos/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer SEU_TOKEN_JWT" \
  -d '{ "preco_base": 129990.00 }'

# Remover (200)
curl -X DELETE http://localhost:3000/veiculos/1 \
  -H "Authorization: Bearer SEU_TOKEN_JWT"
```
