require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const routes = require('./src/routes');
const db = require('./src/database/db');

// Inicia servidor temporário em porta de teste
const app = express();
app.use(cors());
app.use(express.json());
app.use(routes);

const TEST_PORT = 3099;
let server;

function request(method, path, body = null, customHeaders = {}) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const options = {
      hostname: 'localhost',
      port: TEST_PORT,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
        ...customHeaders
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        let parsed = null;
        try {
          parsed = data ? JSON.parse(data) : null;
        } catch (e) {
          parsed = data;
        }
        resolve({ status: res.statusCode, data: parsed });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runTests() {
  server = app.listen(TEST_PORT);
  console.log('='.repeat(74));
  console.log('  BATERIA DE TESTES - API REST VEÍCULOS ETAPA 2 (AUTH + JWT + CRUD)');
  console.log('='.repeat(74));

  let passed = 0;
  let failed = 0;
  let testVehicleId = null;
  const testEmail = `teste_jwt_${Date.now()}@email.com`;
  let authToken = null;

  function assert(condition, title, details = '') {
    if (condition) {
      console.log(`  [PASSOU] ${title}`);
      passed++;
    } else {
      console.error(`  [FALHOU] ${title} - ${details}`);
      failed++;
    }
  }

  try {
    // 1. POST /usuarios - campos faltando ou senha curta -> 400
    const resUserInvalid = await request('POST', '/usuarios', {
      nome: 'Teste',
      email: testEmail,
      senha: '123'
    });
    assert(resUserInvalid.status === 400, 'POST /usuarios rejeita senha com menos de 6 caracteres (400)');

    const resUserMissing = await request('POST', '/usuarios', { nome: 'Sem Email' });
    assert(resUserMissing.status === 400, 'POST /usuarios rejeita campos obrigatórios ausentes (400)');

    // 2. POST /usuarios - cadastro válido -> 201 (sem retornar senha/hash)
    const resUserCreated = await request('POST', '/usuarios', {
      nome: 'Maria Silva',
      email: testEmail,
      senha: '123456'
    });
    assert(
      resUserCreated.status === 201 &&
        resUserCreated.data &&
        resUserCreated.data.id &&
        resUserCreated.data.nome === 'Maria Silva' &&
        resUserCreated.data.email === testEmail &&
        resUserCreated.data.level === 1 &&
        resUserCreated.data.senha === undefined,
      'POST /usuarios cria usuário com status 201, level=1 padrão e sem expor senha'
    );

    // Verifica no banco se a senha foi salva como hash bcrypt ($2b$...)
    const savedRow = await db('usuarios').where({ email: testEmail }).first();
    assert(
      savedRow && savedRow.senha !== '123456' && savedRow.senha.startsWith('$2'),
      'Senha gravada no PostgreSQL como hash bcrypt (não em texto puro)'
    );

    // 3. POST /usuarios - e-mail duplicado -> 409
    const resUserDup = await request('POST', '/usuarios', {
      nome: 'Maria Duplicada',
      email: testEmail,
      senha: '123456'
    });
    assert(resUserDup.status === 409, 'POST /usuarios rejeita e-mail duplicado com status 409');

    // 4. POST /login - faltando campos -> 400
    const resLoginMissing = await request('POST', '/login', { email: testEmail });
    assert(resLoginMissing.status === 400, 'POST /login rejeita requisição sem senha (400)');

    // 5. POST /login - e-mail inexistente e senha incorreta retornam mesmo 401 e mesma mensagem
    const resLoginBadEmail = await request('POST', '/login', {
      email: 'naoexiste@email.com',
      senha: '123456'
    });
    const resLoginBadPass = await request('POST', '/login', {
      email: testEmail,
      senha: 'errada'
    });
    assert(
      resLoginBadEmail.status === 401 &&
        resLoginBadPass.status === 401 &&
        resLoginBadEmail.data &&
        resLoginBadPass.data &&
        resLoginBadEmail.data.erro === resLoginBadPass.data.erro,
      'POST /login retorna o mesmo 401 e mesma mensagem para e-mail inexistente e senha errada'
    );

    // 6. POST /login - credenciais válidas -> 200 + token JWT com payload (id, nome, level)
    const resLoginOk = await request('POST', '/login', {
      email: testEmail,
      senha: '123456'
    });
    authToken = resLoginOk.data && resLoginOk.data.token;
    const decoded = authToken ? jwt.verify(authToken, process.env.JWT_SECRET) : null;
    assert(
      resLoginOk.status === 200 &&
        Boolean(authToken) &&
        decoded &&
        decoded.id === savedRow.id &&
        decoded.nome === 'Maria Silva' &&
        decoded.level === 1 &&
        Boolean(decoded.exp),
      'POST /login retorna 200 e JWT válido contendo id, nome, level e expiração'
    );

    // 7. GET /veiculos continua público (sem token) -> 200
    const resGetPublic = await request('GET', '/veiculos');
    assert(resGetPublic.status === 200 && Array.isArray(resGetPublic.data), 'GET /veiculos é público e retorna 200 sem token');

    // 8. Rotas protegidas sem token -> 401 "Token não informado"
    const resNoTokenPost = await request('POST', '/veiculos', { modelo: 'Sem Auth' });
    assert(
      resNoTokenPost.status === 401 && resNoTokenPost.data && resNoTokenPost.data.erro === 'Token não informado',
      'POST /veiculos sem Authorization retorna 401 "Token não informado"'
    );

    const resBadFormat = await request('PUT', '/veiculos/1', { preco_base: 10 }, { Authorization: 'Basic abc' });
    assert(
      resBadFormat.status === 401 && resBadFormat.data && resBadFormat.data.erro === 'Token não informado',
      'PUT /veiculos/:id fora do formato Bearer retorna 401 "Token não informado"'
    );

    const resDelNoToken = await request('DELETE', '/veiculos/1');
    assert(resDelNoToken.status === 401, 'DELETE /veiculos/:id sem token retorna 401');

    // 9. Token adulterado e token expirado -> 401 "Token inválido ou expirado"
    const resInvalidToken = await request(
      'POST',
      '/veiculos',
      { modelo: 'Token Falso' },
      { Authorization: 'Bearer token.invalido.adulterado' }
    );
    assert(
      resInvalidToken.status === 401 && resInvalidToken.data && resInvalidToken.data.erro === 'Token inválido ou expirado',
      'POST /veiculos com token inválido retorna 401 "Token inválido ou expirado"'
    );

    const expiredToken = jwt.sign({ id: 1, nome: 'Exp', level: 1 }, process.env.JWT_SECRET, { expiresIn: '-10s' });
    const resExpiredToken = await request(
      'POST',
      '/veiculos',
      { modelo: 'Token Expirado' },
      { Authorization: `Bearer ${expiredToken}` }
    );
    assert(
      resExpiredToken.status === 401 && resExpiredToken.data && resExpiredToken.data.erro === 'Token inválido ou expirado',
      'POST /veiculos com token expirado retorna 401 "Token inválido ou expirado"'
    );

    // 10. POST /veiculos com token válido -> 201
    const authHeader = { Authorization: `Bearer ${authToken}` };
    const novoVeiculo = {
      modelo: 'Pulse Abarth Bio-Hybrid Auth Teste',
      tipo_propulsao: 'hibrido',
      ano_modelo: 2026,
      autonomia_km: 650,
      capacidade_bateria_kwh: null,
      preco_base: 149990.00
    };
    const resPostAuth = await request('POST', '/veiculos', novoVeiculo, authHeader);
    assert(
      resPostAuth.status === 201 && resPostAuth.data && resPostAuth.data.id && resPostAuth.data.status_producao === 'em_producao',
      'POST /veiculos autenticado insere registro (201)'
    );
    if (resPostAuth.data && resPostAuth.data.id) {
      testVehicleId = resPostAuth.data.id;
    }

    // 11. GET /veiculos/:id público -> 200
    if (testVehicleId) {
      const resGetId = await request('GET', `/veiculos/${testVehicleId}`);
      assert(resGetId.status === 200 && resGetId.data.id === testVehicleId, `GET /veiculos/:id é público e retorna 200 (ID: ${testVehicleId})`);

      // 12. PUT /veiculos/:id com token válido -> 200
      const resPutAuth = await request(
        'PUT',
        `/veiculos/${testVehicleId}`,
        { preco_base: 155000.00, status_producao: 'descontinuado' },
        authHeader
      );
      assert(
        resPutAuth.status === 200 && Number(resPutAuth.data.preco_base) === 155000 && resPutAuth.data.status_producao === 'descontinuado',
        'PUT /veiculos/:id autenticado atualiza registro (200)'
      );

      // 13. DELETE /veiculos/:id com token válido -> 200
      const resDelAuth = await request('DELETE', `/veiculos/${testVehicleId}`, null, authHeader);
      assert(resDelAuth.status === 200, 'DELETE /veiculos/:id autenticado remove registro (200)');
    }
  } catch (err) {
    console.error('Erro na execução da suíte de testes:', err);
    failed++;
  } finally {
    // Limpa registros de teste criados na tabela usuarios
    await db('usuarios').where({ email: testEmail }).del().catch(() => {});

    console.log('-'.repeat(74));
    console.log(`TOTAL: ${passed + failed} testes | PASSOU: ${passed} | FALHOU: ${failed}`);
    console.log('='.repeat(74));

    server.close();
    await db.destroy();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runTests();
