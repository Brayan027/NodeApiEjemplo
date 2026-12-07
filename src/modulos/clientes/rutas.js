const express = require("express");
const respuestas = require("../../red/respuestas");
const controlador = require("./controlador");
const router = express.Router();

//Milddlware

router.get("/", todos);
router.get("/:id", uno);
router.put(`/:eliminar`,eliminar);
router.post('/',agregar);


async function todos(req, res,next) {
  try {
    const items = await controlador.todos();
    respuestas.success(req, res, items, 200);
  } catch (err) {
next(err);
  }
}

async function uno(req, res,next) {
  try {
    const items = await controlador.uno(req.params.id);
    respuestas.success(req, res, items, 200);
  } catch (err) {
next(err);
  }
}

async function eliminar(req, res,next) {
  try {
    const items = await controlador.eliminar(req.body);
    respuestas.success(req, res, 'Item eliminado con exito', 200);
  } catch (err) {
next(err);
  }
}



async function agregar(req, res,next) {
  try {
    const items = await controlador.agregar(req.body);

    if(req.body.id===0){
mensaje='Mensaje item guadardado con exito';

    }else {

        mensaje='Mensaje item actualizado con exito';

    }
    respuestas.success(req, res, mensaje, 200);
  } catch (err) {
next(err);
  }
}
module.exports = router;
