const express = require("express");
const respuestas = require("../../red/respuestas");
const controlador = require("./controlador");
const router = express.Router();

//Milddlware

router.get("/", todos);
router.get("/:id", uno);
router.put(`/:eliminar`,eliminar);

async function todos(req, res) {
  try {
    const items = await controlador.todos();
    respuestas.success(req, res, items, 200);
  } catch (err) {
    respuestas.error(req, res, err, 500);
  }
}

async function uno(req, res) {
  try {
    const items = await controlador.uno(req.params.id);
    respuestas.success(req, res, items, 200);
  } catch (err) {
    respuestas.error(req, res, err, 500);
  }
}

async function eliminar(req, res) {
  try {
    const items = await controlador.eliminar(req.body);
    respuestas.success(req, res, 'Item eliminado con exito', 200);
  } catch (err) {
    respuestas.error(req, res, err, 500);
  }
}

module.exports = router;
