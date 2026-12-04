const { Router } = require('express');
const veiculoController = require('./controllers/veiculoController');
const usuarioController = require('./controllers/usuarioController');
const auth = require('./middlewares/auth');

const routes = Router();

// Rotas públicas de autenticação e usuários
routes.post('/usuarios', usuarioController.createUser);
routes.post('/login', usuarioController.authUser);

// Rotas públicas de consulta de /veiculos
routes.get('/veiculos', veiculoController.listar);
routes.get('/veiculos/:id', veiculoController.buscarPorId);

// Rotas protegidas por JWT de /veiculos
routes.post('/veiculos', auth, veiculoController.criar);
routes.put('/veiculos/:id', auth, veiculoController.atualizar);
routes.delete('/veiculos/:id', auth, veiculoController.remover);

module.exports = routes;

