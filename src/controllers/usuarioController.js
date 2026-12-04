const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../database/db');

const BCRYPT_SALT_ROUNDS = 10;
const MENSAGEM_CREDENCIAIS_INVALIDAS = 'Credenciais inválidas';

const usuarioController = {
  /**
   * POST /usuarios
   * Cadastra um novo usuário com senha criptografada via bcrypt.
   */
  async createUser(req, res) {
    try {
      const { nome, email, senha, level } = req.body;

      if (
        !nome ||
        typeof nome !== 'string' ||
        !nome.trim() ||
        !email ||
        typeof email !== 'string' ||
        !email.trim() ||
        !email.includes('@') ||
        !senha ||
        typeof senha !== 'string'
      ) {
        return res.status(400).json({
          erro: 'Campos obrigatórios inválidos ou ausentes: nome, email e senha são requeridos.'
        });
      }

      if (senha.length < 6) {
        return res.status(400).json({
          erro: 'A senha deve conter no mínimo 6 caracteres.'
        });
      }

      const levelFinal = level !== undefined && level !== null ? Number(level) : 1;
      if (!Number.isInteger(levelFinal) || levelFinal < 1) {
        return res.status(400).json({
          erro: 'O campo level deve ser um número inteiro válido.'
        });
      }

      const emailNormalizado = email.trim().toLowerCase();

      const usuarioExistente = await db('usuarios')
        .where({ email: emailNormalizado })
        .first();

      if (usuarioExistente) {
        return res.status(409).json({
          erro: 'E-mail já cadastrado.'
        });
      }

      const senhaHash = await bcrypt.hash(senha, BCRYPT_SALT_ROUNDS);

      const [novoUsuario] = await db('usuarios')
        .insert({
          nome: nome.trim(),
          email: emailNormalizado,
          senha: senhaHash,
          level: levelFinal
        })
        .returning(['id', 'nome', 'email', 'level']);

      return res.status(201).json(novoUsuario);
    } catch (error) {
      if (error && error.code === '23505') {
        return res.status(409).json({
          erro: 'E-mail já cadastrado.'
        });
      }
      console.error('Erro ao cadastrar usuário:', error);
      return res.status(500).json({
        erro: 'Erro interno ao cadastrar usuário no banco de dados.'
      });
    }
  },

  /**
   * POST /login
   * Autentica o usuário via e-mail/senha e devolve um token JWT.
   */
  async authUser(req, res) {
    try {
      const { email, senha } = req.body;

      if (
        !email ||
        typeof email !== 'string' ||
        !email.trim() ||
        !senha ||
        typeof senha !== 'string'
      ) {
        return res.status(400).json({
          erro: 'Campos obrigatórios ausentes: email e senha são requeridos.'
        });
      }

      const emailNormalizado = email.trim().toLowerCase();

      const usuario = await db('usuarios')
        .where({ email: emailNormalizado })
        .first();

      if (!usuario) {
        return res.status(401).json({
          erro: MENSAGEM_CREDENCIAIS_INVALIDAS
        });
      }

      const senhaConfere = await bcrypt.compare(senha, usuario.senha);
      if (!senhaConfere) {
        return res.status(401).json({
          erro: MENSAGEM_CREDENCIAIS_INVALIDAS
        });
      }

      const secret = process.env.JWT_SECRET;
      if (!secret) {
        console.error('Variável de ambiente JWT_SECRET não configurada.');
        return res.status(500).json({
          erro: 'Erro de configuração de autenticação no servidor.'
        });
      }

      const payload = {
        id: usuario.id,
        nome: usuario.nome,
        level: usuario.level
      };

      const token = jwt.sign(payload, secret, {
        expiresIn: process.env.JWT_EXPIRES_IN || '1h'
      });

      return res.status(200).json({
        token,
        mensagem: 'Autenticação realizada com sucesso'
      });
    } catch (error) {
      console.error('Erro ao autenticar usuário:', error);
      return res.status(500).json({
        erro: 'Erro interno ao autenticar usuário.'
      });
    }
  }
};

module.exports = usuarioController;
