const express = require('express');
const config= require('./config');
const clientes=require('./modulos/clientes/rutas');
const morgan= require('morgan');
const app=express();
const error=require('./red/error');


app.use(morgan('dev'));

app.use(express.json());
app.use(express.urlencoded({extended:true}));

app.set('port',config.app.port);

//rutas

app.use('/api/clientes',clientes);

app.use(error);




module.exports= app;

