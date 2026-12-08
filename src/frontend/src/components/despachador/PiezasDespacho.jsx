// src/components/despachador/PiezasDespacho.jsx — piezas visuales compartidas por las pantallas de la Épica 6
import React from 'react';
import { NavLink } from 'react-router-dom';
import { Package, RefreshCw } from 'lucide-react';
import { PESTANAS, etiquetaEtapa, ETAPAS_DESPACHO, cop, etiquetaPago, notaPago, zonaDe } from '../../utils/despacho';

// Pestañas Pendientes · Asignados · Despacho de pedidos. `activa` fuerza la pestaña resaltada (vista de detalle).
export function PestanasDespacho({ activa }) {
    return (
        <nav className="des-pestanas" aria-label="Secciones de pedidos">
            {PESTANAS.map((p) => (
                <NavLink
                    key={p.clave}
                    to={p.ruta}
                    className={({ isActive }) => `des-pestana${(activa ? activa === p.clave : isActive) ? ' activa' : ''}`}
                    aria-current={activa === p.clave ? 'page' : undefined}
                >
                    {p.texto}
                </NavLink>
            ))}
        </nav>
    );
}

// Insignia de la columna "Responsable / estado": Preparado, En preparación, Despachado, Cancelado.
export function InsigniaEtapa({ etapa }) {
    const tono = ETAPAS_DESPACHO[etapa]?.tono || 'gris';
    return <span className={`des-insignia des-insignia-${tono}`} data-etapa={etapa}>{etiquetaEtapa(etapa)}</span>;
}

// Resumen del pedido dentro de los modales (Asignar domiciliario / Confirmar despacho).
export function ResumenPedido({ pedido, conDomiciliario = false }) {
    const d = pedido.direccion || {};
    const zona = zonaDe(d).replace(' · ', ', ');
    const telefono = pedido.clienteTelefono || d.telefono;
    return (
        <div className="des-resumen">
            <div className="des-resumen-fila">
                <strong>Pedido {pedido.numero}</strong>
                <strong>{cop(pedido.total)}</strong>
            </div>
            <p className="des-resumen-cliente">{[pedido.clienteNombre || d.nombre, telefono].filter(Boolean).join(' · ')}</p>
            <p className="des-resumen-dir">{[d.linea, zona].filter(Boolean).join(' · ')}</p>
            {conDomiciliario ? (
                <p className="des-resumen-extra">Domiciliario asignado: {pedido.domiciliario?.nombre || 'Sin asignar'}</p>
            ) : (
                <p className="des-resumen-extra">Método de pago: {etiquetaPago(pedido.metodoPago)} · {notaPago(pedido)}</p>
            )}
        </div>
    );
}

// Estado vacío de las tablas (E6-HU1-CA2, E6-HU4-CA2).
export function VacioDespacho({ titulo, texto, onActualizar }) {
    return (
        <div className="des-vacio">
            <Package size={22} aria-hidden="true" className="des-vacio-icono" />
            <h2 className="des-vacio-titulo">{titulo}</h2>
            <p className="des-vacio-texto">{texto}</p>
            <button type="button" className="des-boton des-boton-borde" onClick={onActualizar}>
                <RefreshCw size={14} aria-hidden="true" /> Actualizar listado
            </button>
        </div>
    );
}
