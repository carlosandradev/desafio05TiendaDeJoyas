const express = require('express');
const app = express();
const cors = require('cors');
const { Pool } = require('pg');
const format = require('pg-format');

app.use(cors());
app.use(express.json());

const pool = new Pool({
  host: 'localhost',
  user: 'carl_andrade13',
  password: '',
  database: 'joyas',
  allowExitOnIdle: true,
});

// Middleware para reportar consultas (Requerimiento 3)
const reportarConsulta = async (req, res, next) => {
  const url = req.url;
  console.log(`Hoy ${new Date()} Se ha recibido una consulta en la ruta ${url}`);
  next();
};

app.listen(3000, () => {
  console.log('Servidor encendido en el puerto 3000');
});

const prepararHATEOAS = (joyas) => {
  const results = joyas.map((m) => {
    return {
      name: m.nombre,
      href: `/joyas/joya/${m.id}`,
    };
  });
  const total = joyas.length;
  const stockTotal = joyas.reduce((a, b) => a + b.stock, 0);
  return {
    total,
    stockTotal,
    results,
  };
};

// RUTA 1: GET /joyas (Con HATEOAS, Paginación y Orden)
app.get('/joyas', reportarConsulta, async (req, res) => {
  try {
    const { limits = 10, page = 1, order_by = "id_ASC" } = req.query;
    const [campo, direccion] = order_by.split("_");
    const offset = (page - 1) * limits;
    const formattedQuery = format('SELECT * FROM inventario ORDER BY %s %s LIMIT %s OFFSET %s', campo, direccion, limits, offset);
    const { rows: joyas } = await pool.query(formattedQuery);
    const response = prepararHATEOAS(joyas);
    res.json(response);
  } catch (error) {
    console.log(error);
    res.status(500).send("Error al obtener joyas");
  }
});

// RUTA 2: GET /joyas/filtros (Filtrado por precio, metal, categoria)
app.get('/joyas/filtros', reportarConsulta, async (req, res) => {
  try {
    const { precio_max, precio_min, categoria, metal } = req.query;
    let filtros = [];
    let values = [];

    const agregarFiltro = (campo, comparador, valor) => {
      values.push(valor);
      const { length } = values;
      filtros.push(`${campo} ${comparador} $${length}`);
    };

    if (precio_max) agregarFiltro('precio', '<=', precio_max);
    if (precio_min) agregarFiltro('precio', '>=', precio_min);
    if (categoria) agregarFiltro('categoria', '=', categoria);
    if (metal) agregarFiltro('metal', '=', metal);

    let consulta = "SELECT * FROM inventario";
    if (filtros.length > 0) {
      filtros = filtros.join(" AND ");
      consulta += ` WHERE ${filtros}`;
    }

    const { rows: joyas } = await pool.query(consulta, values);
    const response = prepararHATEOAS(joyas);
    res.json(response);
  } catch (error) {
    console.log(error);
    res.status(500).send("Error al filtrar joyas");
  }
});