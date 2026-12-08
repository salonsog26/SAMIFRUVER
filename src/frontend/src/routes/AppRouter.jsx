// src/routes/AppRouter.jsx
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import CatalogoPublico from '../pages/public/CatalogoPublico';
import Login from '../pages/public/Login';
import Registro from '../pages/public/Registro';
import Perfil from '../pages/public/Perfil';
import Carrito from '../pages/public/Carrito';
import PedidoCreado from '../pages/public/PedidoCreado';
import Pedidos from '../pages/public/Pedidos';
import SeguimientoPedido from '../pages/public/SeguimientoPedido';
import MetodosPago from '../pages/public/MetodosPago';

import ConsultarProductos from '../pages/admin/ConsultarProductos';
import RegistrarProducto from '../pages/admin/RegistrarProducto';
import EditarProducto from '../pages/admin/EditarProducto';

import DomiciliarioLayout from '../components/domiciliario/DomiciliarioLayout';
import MisPedidos from '../pages/domiciliario/MisPedidos';
import DetallePedido from '../pages/domiciliario/DetallePedido';
import HistorialEntregas from '../pages/domiciliario/HistorialEntregas';
import PerfilDomiciliario from '../pages/domiciliario/PerfilDomiciliario';

import DespachadorLayout from '../components/despachador/DespachadorLayout';
import PedidosDespacho from '../pages/despachador/PedidosDespacho';
import DetallePedidoDespacho from '../pages/despachador/DetallePedidoDespacho';
import PerfilDespachador from '../pages/despachador/PerfilDespachador';

import RutaProtegida from './RutaProtegida';

function AppRouter() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<CatalogoPublico />} />

                <Route path="/login" element={<Login />} />
                <Route path="/registro" element={<Registro />} />

                <Route path="/perfil" element={<RutaProtegida rolRequerido="cliente"><Perfil /></RutaProtegida>} />

                <Route path="/carrito" element={<RutaProtegida rolRequerido="cliente"><Carrito /></RutaProtegida>} />
                <Route path="/pedido-creado/:id" element={<RutaProtegida rolRequerido="cliente"><PedidoCreado /></RutaProtegida>} />
                <Route path="/pedidos" element={<RutaProtegida rolRequerido="cliente"><Pedidos /></RutaProtegida>} />
                <Route path="/pedidos/:id" element={<RutaProtegida rolRequerido="cliente"><SeguimientoPedido /></RutaProtegida>} />

                <Route path="/metodos-pago" element={<RutaProtegida rolRequerido="cliente"><MetodosPago /></RutaProtegida>} />

                <Route path="/admin/dashboard" element={<Navigate to="/admin/productos" replace />} />
                <Route path="/admin/productos" element={<RutaProtegida rolRequerido="admin"><ConsultarProductos /></RutaProtegida>} />
                <Route path="/admin/productos/nuevo" element={<RutaProtegida rolRequerido="admin"><RegistrarProducto /></RutaProtegida>} />
                <Route path="/admin/productos/editar/:id" element={<RutaProtegida rolRequerido="admin"><EditarProducto /></RutaProtegida>} />

                <Route path="/domiciliario" element={<RutaProtegida rolRequerido="domiciliario"><DomiciliarioLayout /></RutaProtegida>}>
                    <Route index element={<Navigate to="pedidos" replace />} />
                    <Route path="pedidos" element={<MisPedidos />} />
                    <Route path="pedidos/:id" element={<DetallePedido />} />
                    <Route path="historial" element={<HistorialEntregas />} />
                    <Route path="perfil" element={<PerfilDomiciliario />} />
                </Route>

                {/* Épica 6 — Login → Inicio → Pedidos (Pendientes · Asignados · Despacho de pedidos) */}
                <Route path="/despachador" element={<RutaProtegida rolRequerido="despachador"><DespachadorLayout /></RutaProtegida>}>
                    <Route index element={<Navigate to="pedidos/pendientes" replace />} />
                    <Route path="pedidos" element={<Navigate to="pendientes" replace />} />
                    <Route path="pedidos/pendientes" element={<PedidosDespacho key="pendientes" vista="pendientes" />} />
                    <Route path="pedidos/asignados" element={<PedidosDespacho key="asignados" vista="asignados" />} />
                    <Route path="pedidos/despacho" element={<PedidosDespacho key="despacho" vista="despacho" />} />
                    <Route path="pedidos/:origen/:id" element={<DetallePedidoDespacho />} />
                    <Route path="perfil" element={<PerfilDespachador />} />
                </Route>

                <Route path="*" element={<div style={{ textAlign: 'center', marginTop: '50px' }}><h2>404 - Página no encontrada</h2></div>} />
            </Routes>
        </BrowserRouter>
    );
}

export default AppRouter;