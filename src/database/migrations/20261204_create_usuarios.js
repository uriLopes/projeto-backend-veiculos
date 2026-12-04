/**
 * Migration para criação da tabela usuarios (Etapa 2).
 * Utiliza hasTable para manter compatibilidade caso a tabela já tenha sido criada via SQL.
 */
exports.up = async function (knex) {
  const exists = await knex.schema.hasTable('usuarios');
  if (!exists) {
    await knex.schema.createTable('usuarios', (table) => {
      table.increments('id').primary();
      table.string('nome', 100).notNullable();
      table.string('email', 150).notNullable().unique();
      table.string('senha', 100).notNullable();
      table.integer('level').notNullable().defaultTo(1);
    });
  }
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('usuarios');
};
