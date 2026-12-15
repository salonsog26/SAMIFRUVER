// Pruebas de la interfaz del despachador (Épica 6: E6-HU1, E6-HU2, E6-HU3, E6-HU4) y su integración
// con el login, las rutas protegidas y el portal del domiciliario (Épica 5).
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PedidosDespacho from '../pages/despachador/PedidosDespacho';
import DetallePedidoDespacho from '../pages/despachador/DetallePedidoDespacho';
import DespachadorLayout from '../components/despachador/DespachadorLayout';
import RutaProtegida from '../routes/RutaProtegida';
import Login from '../pages/public/Login';
import MisPedidos from '../pages/domiciliario/MisPedidos';
import { DomiciliarioAvisosProvider } from '../context/DomiciliarioAvisosContext';
import { obtenerSesion } from '../utils/auth';
import {
    renderEnRutas, simularFetch, llamadasA, ponerSesion, SESION_DESPACHADOR, SESION_DOMICILIARIO
} from './utils.jsx';

const rutaActual = () => screen.getByTestId('ruta-actual').textContent;
const hace = (min) => new Date(Date.now() - min * 60000).toISOString();

const DOMS = {
    1: { id: 1, nombre: 'Carlos Ruiz', telefono: '310 555 0194', vehiculo: 'Moto', foto: '' },
    2: { id: 2, nombre: 'Ana Beltrán', telefono: '311 555 0127', vehiculo: 'Moto', foto: '' }
};
const DESPACHO_PENDIENTE = { estado: 'pendiente', preparacion: 'en_preparacion', etapa: 'en_preparacion', puedeAsignar: true, puedeMarcarPreparado: true, listoParaDespacho: false };

// Pedido como lo devuelve /api/despacho (serializador de pedidos + domiciliario + despacho).
const desPedido = (id, extra = {}) => ({
    id, numero: `SF-${1000 + id}`, estado: 'recibido',
    subtotal: 27000, domicilio: 5000, total: 32000,
    metodoPago: 'efectivo', pagoDetalle: '', pagoEstado: 'pendiente',
    direccion: { alias: 'Chapinero', nombre: 'Lucía Martínez', linea: 'Carrera 15 # 63-42, apto. 302', ciudad: 'Bogotá', telefono: '310 456 7890', indicaciones: '' },
    clienteNombre: 'Lucía Martínez', clienteTelefono: '310 456 7890',
    creadoEn: hace(30), asignadoEn: null, preparadoEn: null, despachadoEn: null, devolucionIniciada: false,
    items: [
        { id: 1, nombre: 'Tomate chonto', imagen: '/images/tomate-chonto.webp', unidad: 'lb', precioUnitario: 5000, cantidad: 2, subtotal: 10000 },
        { id: 2, nombre: 'Aguacate Hass', imagen: '/images/producto-defecto.webp', unidad: 'lb', precioUnitario: 9000, cantidad: 1, subtotal: 9000 }
    ],
    domiciliario: null,
    despacho: { ...DESPACHO_PENDIENTE },
    ...extra
});
const asignado = (id, { dom = 1, preparado = false, ...extra } = {}) => desPedido(id, {
    estado: 'preparacion', domiciliario: DOMS[dom], asignadoEn: hace(20), preparadoEn: preparado ? hace(10) : null,
    despacho: {
        estado: 'pendiente', preparacion: preparado ? 'preparado' : 'en_preparacion', etapa: preparado ? 'preparado' : 'en_preparacion',
        puedeAsignar: false, puedeMarcarPreparado: !preparado, listoParaDespacho: preparado
    },
    ...extra
});
const despachado = (id) => asignado(id, {
    preparado: true, despachadoEn: hace(2),
    despacho: { estado: 'despachado', preparacion: 'preparado', etapa: 'despachado', puedeAsignar: false, puedeMarcarPreparado: false, listoParaDespacho: false }
});
const cancelado = (id) => asignado(id, {
    preparado: true, estado: 'cancelado',
    despacho: { estado: 'bloqueado', preparacion: 'cancelado', etapa: 'cancelado', puedeAsignar: false, puedeMarcarPreparado: false, listoParaDespacho: false }
});

const lista = (pedidos) => ({ json: { pedidos, total: pedidos.length } });
const domiciliarios = (disponibles = [1]) => ({
    json: {
        domiciliarios: Object.values(DOMS).map((d) => ({ ...d, disponible: disponibles.includes(d.id) })),
        disponibles: disponibles.length
    }
});

const RUTAS = [
    { path: '/despachador/pedidos/pendientes', element: <PedidosDespacho key="pendientes" vista="pendientes" /> },
    { path: '/despachador/pedidos/asignados', element: <PedidosDespacho key="asignados" vista="asignados" /> },
    { path: '/despachador/pedidos/despacho', element: <PedidosDespacho key="despacho" vista="despacho" /> },
    { path: '/despachador/pedidos/:origen/:id', element: <DetallePedidoDespacho /> }
];
const montar = (inicial, rutasFetch) => {
    const f = simularFetch(rutasFetch);
    renderEnRutas(RUTAS, inicial);
    return f;
};

beforeEach(() => ponerSesion(SESION_DESPACHADOR));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

// ====================================================================== E6-HU1
describe('E6-HU1 Consultar pedidos pendientes', () => {
    it('CA1: muestra número, fecha, cliente, dirección, total y método de pago con la acción de asignar', async () => {
        const f = montar('/despachador/pedidos/pendientes', {
            'GET /api/despacho/pedidos?vista=pendientes': lista([desPedido(47), desPedido(52, { clienteNombre: 'Andrés Gómez', metodoPago: 'tarjeta', total: 48500 })])
        });
        expect(await screen.findByText('SF-1047')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Pedidos pendientes' })).toBeInTheDocument();
        expect(screen.getByText('Consulta los pedidos confirmados y asigna un responsable de entrega.')).toBeInTheDocument();
        expect(screen.getByText('2 pedidos')).toBeInTheDocument();
        const fila = document.querySelector('[data-pedido="SF-1047"]');
        expect(within(fila).getByText('Lucía Martínez')).toBeInTheDocument();
        expect(within(fila).getByText('Carrera 15 # 63-42, apto. 302')).toBeInTheDocument();
        expect(within(fila).getByText('$32.000 COP')).toBeInTheDocument();
        expect(within(fila).getByText('Efectivo')).toBeInTheDocument();
        expect(within(document.querySelector('[data-pedido="SF-1052"]')).getByText('Tarjeta')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: 'Asignar domiciliario' })).toHaveLength(2);
        // La cabecera del despachador se envía al backend.
        expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer t');
    });

    it('CA2: sin pedidos pendientes muestra "No hay pedidos pendientes por el momento"', async () => {
        montar('/despachador/pedidos/pendientes', { 'GET /api/despacho/pedidos?vista=pendientes': lista([]) });
        expect(await screen.findByText('No hay pedidos pendientes por el momento')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Actualizar listado/ })).toBeInTheDocument();
    });

    it('CA3: un pedido nuevo confirmado se incorpora al listado con aviso y etiqueta "Nuevo"', async () => {
        vi.stubEnv('VITE_DESPACHO_POLL_MS', '50');
        let llamadas = 0;
        montar('/despachador/pedidos/pendientes', {
            'GET /api/despacho/pedidos?vista=pendientes': () => (++llamadas === 1 ? lista([desPedido(47)]) : lista([desPedido(63), desPedido(47)]))
        });
        await screen.findByText('SF-1047');
        expect(await screen.findByText('Nuevo pedido confirmado: SF-1063. Ya está disponible para asignar.', {}, { timeout: 3000 })).toBeInTheDocument();
        const filaNueva = document.querySelector('[data-pedido="SF-1063"]');
        expect(filaNueva.className).toContain('nuevo');
        expect(within(filaNueva).getByText('Nuevo')).toBeInTheDocument();
    });

    it('CA4: un pedido cancelado por el cliente sale del listado con aviso', async () => {
        vi.stubEnv('VITE_DESPACHO_POLL_MS', '50');
        let llamadas = 0;
        montar('/despachador/pedidos/pendientes', {
            'GET /api/despacho/pedidos?vista=pendientes': () => (++llamadas === 1 ? lista([desPedido(47), desPedido(52)]) : lista([desPedido(47)])),
            'GET /api/despacho/pedidos/52': { json: { pedido: desPedido(52, { estado: 'cancelado' }) } }
        });
        await screen.findByText('SF-1052');
        expect(await screen.findByText('El cliente canceló el pedido SF-1052. Se retiró del listado y no puede asignarse.', {}, { timeout: 3000 })).toBeInTheDocument();
        expect(screen.queryByText('SF-1052')).not.toBeInTheDocument();
    });

    it('la búsqueda filtra por número de pedido o cliente', async () => {
        montar('/despachador/pedidos/pendientes?busqueda=SF-1047', {
            'GET /api/despacho/pedidos?vista=pendientes': lista([desPedido(47), desPedido(52, { clienteNombre: 'Andrés Gómez' })])
        });
        await screen.findByText('SF-1047');
        expect(screen.queryByText('SF-1052')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Limpiar' })).toBeInTheDocument();
    });
});

// ====================================================================== E6-HU2
describe('E6-HU2 Asignar domiciliario', () => {
    const abrirModal = async (extras = {}) => {
        const f = montar('/despachador/pedidos/pendientes', {
            'GET /api/despacho/pedidos?vista=pendientes': lista([desPedido(47)]),
            'GET /api/despacho/domiciliarios': domiciliarios([1]),
            'GET /api/despacho/pedidos?vista=asignados': lista([asignado(47)]),
            ...extras
        });
        await screen.findByText('SF-1047');
        await userEvent.click(screen.getByRole('button', { name: 'Asignar domiciliario' }));
        const dialogo = await screen.findByRole('dialog');
        return { f, dialogo };
    };

    it('muestra el resumen del pedido y los domiciliarios con su disponibilidad', async () => {
        const { dialogo } = await abrirModal();
        expect(within(dialogo).getByText('Pedido SF-1047')).toBeInTheDocument();
        expect(within(dialogo).getByText('Lucía Martínez · 310 456 7890')).toBeInTheDocument();
        expect(within(dialogo).getByText('Método de pago: Efectivo · Cobrar al entregar')).toBeInTheDocument();
        expect(await within(dialogo).findByRole('option', { name: /Carlos Ruiz/ })).toBeInTheDocument();
        expect(within(dialogo).getByRole('option', { name: /Ana Beltrán/ })).toHaveAttribute('aria-disabled', 'true');
        expect(within(dialogo).getByText('Disponible')).toBeInTheDocument();
        expect(within(dialogo).getByText('No disponible')).toBeInTheDocument();
    });

    it('CA1: asignación exitosa → POST, mensaje y el pedido pasa a Asignados', async () => {
        const { f, dialogo } = await abrirModal({
            'POST /api/despacho/pedidos/47/asignar': { json: { mensaje: 'Domiciliario asignado correctamente', pedido: asignado(47) } }
        });
        await userEvent.click(await within(dialogo).findByRole('option', { name: /Carlos Ruiz/ }));
        expect(within(dialogo).getByText('Carlos Ruiz está disponible para recibir el pedido.')).toBeInTheDocument();
        await userEvent.click(within(dialogo).getByRole('button', { name: 'Asignar domiciliario' }));
        await waitFor(() => expect(rutaActual()).toBe('/despachador/pedidos/asignados'));
        const post = llamadasA(f, 'POST /api/despacho/pedidos/47/asignar');
        expect(post).toHaveLength(1);
        expect(JSON.parse(post[0][1].body)).toEqual({ domiciliarioId: 1 });
        expect(await screen.findByText('Domiciliario asignado correctamente')).toBeInTheDocument();
    });

    it('CA2: sin domiciliarios disponibles → aviso y el botón de asignar deshabilitado', async () => {
        const { f, dialogo } = await abrirModal({ 'GET /api/despacho/domiciliarios': domiciliarios([]) });
        expect(await within(dialogo).findByText('No hay domiciliarios disponibles en este momento')).toBeInTheDocument();
        expect(within(dialogo).getByText('Sin disponibilidad')).toBeInTheDocument();
        expect(within(dialogo).getByRole('button', { name: 'Asignar domiciliario' })).toBeDisabled();
        expect(llamadasA(f, 'POST /api/despacho/pedidos/47/asignar')).toHaveLength(0);
    });

    it('CA3: asignar sin seleccionar → "Debe seleccionar un domiciliario" y el campo resaltado', async () => {
        const { f, dialogo } = await abrirModal();
        await within(dialogo).findByRole('option', { name: /Carlos Ruiz/ });
        await userEvent.click(within(dialogo).getByRole('button', { name: 'Asignar domiciliario' }));
        expect(within(dialogo).getByText('Debe seleccionar un domiciliario')).toBeInTheDocument();
        expect(within(dialogo).getByRole('button', { name: 'Domiciliario *' })).toHaveAttribute('aria-invalid', 'true');
        expect(llamadasA(f, 'POST /api/despacho/pedidos/47/asignar')).toHaveLength(0);
    });

    it('CA4: pedido ya asignado → aviso, se conserva la asignación y ofrece "Ver pedido asignado"', async () => {
        const { dialogo } = await abrirModal({
            'POST /api/despacho/pedidos/47/asignar': { status: 409, json: { mensaje: 'Este pedido ya tiene un domiciliario asignado', pedido: asignado(47) } },
            'GET /api/despacho/pedidos/47': { json: { pedido: asignado(47) } }
        });
        await userEvent.click(await within(dialogo).findByRole('option', { name: /Carlos Ruiz/ }));
        await userEvent.click(within(dialogo).getByRole('button', { name: 'Asignar domiciliario' }));
        expect(await within(dialogo).findByText('Este pedido ya tiene un domiciliario asignado')).toBeInTheDocument();
        expect(within(dialogo).getByText('Se conserva la asignación a Carlos Ruiz. No se permite asignar un segundo domiciliario.')).toBeInTheDocument();
        await userEvent.click(within(dialogo).getByRole('button', { name: 'Ver pedido asignado' }));
        await waitFor(() => expect(rutaActual()).toBe('/despachador/pedidos/asignados/47'));
    });

    it('CA5: error del servidor → "No fue posible asignar el domiciliario. Intente nuevamente" y sigue en Pendientes', async () => {
        const { dialogo } = await abrirModal({
            'POST /api/despacho/pedidos/47/asignar': { status: 500, json: { mensaje: 'Error interno del servidor.' } }
        });
        await userEvent.click(await within(dialogo).findByRole('option', { name: /Carlos Ruiz/ }));
        await userEvent.click(within(dialogo).getByRole('button', { name: 'Asignar domiciliario' }));
        expect(await within(dialogo).findByText('No fue posible asignar el domiciliario. Intente nuevamente')).toBeInTheDocument();
        expect(within(dialogo).getByText('La asignación no se modificó. Puedes volver a intentarlo.')).toBeInTheDocument();
        expect(rutaActual()).toBe('/despachador/pedidos/pendientes');
    });

    it('Cancelar cierra el modal sin asignar', async () => {
        const { f, dialogo } = await abrirModal();
        await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(llamadasA(f, 'POST /api/despacho/pedidos/47/asignar')).toHaveLength(0);
    });
});

// ====================================================================== E6-HU3
describe('E6-HU3 Despachar el pedido', () => {
    const abrirDespacho = async (extras = {}) => {
        const f = montar('/despachador/pedidos/despacho', {
            'GET /api/despacho/pedidos?vista=despacho': lista([asignado(47, { preparado: true })]),
            'GET /api/despacho/pedidos?vista=asignados': lista([despachado(47)]),
            ...extras
        });
        await screen.findByText('SF-1047');
        await userEvent.click(screen.getByRole('button', { name: 'Confirmar despacho' }));
        const dialogo = await screen.findByRole('dialog');
        return { f, dialogo };
    };

    it('lista solo pedidos preparados con domiciliario y abre la confirmación con la información del pedido', async () => {
        const { dialogo } = await abrirDespacho();
        expect(within(dialogo).getByText('¿Confirma que el pedido fue entregado al domiciliario para iniciar el proceso de entrega?')).toBeInTheDocument();
        expect(within(dialogo).getByText('Domiciliario asignado: Carlos Ruiz')).toBeInTheDocument();
        expect(within(dialogo).getByText('Preparación: Preparado · El pedido se entregará a Carlos Ruiz.')).toBeInTheDocument();
        expect(within(dialogo).getByText(/El seguimiento seguirá en "En preparación"/)).toBeInTheDocument();
    });

    it('CA1: despacho exitoso → POST, mensaje con fecha y notificación, y pasa a Asignados', async () => {
        const { f, dialogo } = await abrirDespacho({
            'POST /api/despacho/pedidos/47/despachar': { json: { mensaje: 'Pedido despachado correctamente', pedido: despachado(47), notificacion: { domiciliarioId: 1, mensaje: 'Carlos Ruiz notificado para recoger el pedido.' } } }
        });
        await userEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar despacho' }));
        await waitFor(() => expect(rutaActual()).toBe('/despachador/pedidos/asignados'));
        expect(llamadasA(f, 'POST /api/despacho/pedidos/47/despachar')).toHaveLength(1);
        expect(await screen.findByText(/Pedido despachado correctamente · .* · Carlos Ruiz notificado para recoger\./)).toBeInTheDocument();
    });

    it('CA4: cancelar la confirmación cierra el modal sin registrar el despacho', async () => {
        const { f, dialogo } = await abrirDespacho();
        await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(llamadasA(f, 'POST /api/despacho/pedidos/47/despachar')).toHaveLength(0);
        expect(rutaActual()).toBe('/despachador/pedidos/despacho');
    });

    it('CA5: error al despachar → mensaje y no se modifica el pedido', async () => {
        const { dialogo } = await abrirDespacho({ 'POST /api/despacho/pedidos/47/despachar': { status: 500, json: {} } });
        await userEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar despacho' }));
        expect(await within(dialogo).findByText('No fue posible despachar el pedido. Intente nuevamente')).toBeInTheDocument();
        expect(rutaActual()).toBe('/despachador/pedidos/despacho');
        expect(screen.getByText('SF-1047', { selector: '.des-numero' })).toBeInTheDocument();
    });

    it('CA2: pedido sin domiciliario → aviso y "Confirmar despacho" deshabilitado', async () => {
        montar('/despachador/pedidos/pendientes/47', {
            'GET /api/despacho/pedidos/47': { json: { pedido: desPedido(47, { estado: 'preparacion', preparadoEn: hace(5), despacho: { ...DESPACHO_PENDIENTE, preparacion: 'preparado', puedeMarcarPreparado: false } }) } }
        });
        expect(await screen.findByText('Debe asignar un domiciliario antes de despachar el pedido')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Confirmar despacho' })).toBeDisabled();
        expect(screen.getAllByRole('button', { name: 'Asignar domiciliario' }).length).toBeGreaterThan(0);
    });

    it('CA3: pedido no preparado → aviso y "Confirmar despacho" deshabilitado', async () => {
        montar('/despachador/pedidos/asignados/47', { 'GET /api/despacho/pedidos/47': { json: { pedido: asignado(47) } } });
        expect(await screen.findByText('El pedido aún no está listo para ser despachado')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Confirmar despacho' })).toBeDisabled();
    });

    it('"Marcar como preparado" confirma la preparación y deja el pedido listo para despacho', async () => {
        const f = montar('/despachador/pedidos/asignados/47', {
            'GET /api/despacho/pedidos/47': { json: { pedido: asignado(47) } },
            'POST /api/despacho/pedidos/47/preparado': { json: { mensaje: 'Pedido marcado como preparado', pedido: asignado(47, { preparado: true }) } }
        });
        await userEvent.click(await screen.findByRole('button', { name: /Marcar como preparado/ }));
        expect(await screen.findByText('Pedido marcado como preparado')).toBeInTheDocument();
        expect(screen.getByText('Pedido preparado y con domiciliario asignado. Disponible en Despacho de pedidos.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Ir a Despacho de pedidos' })).toBeInTheDocument();
        expect(llamadasA(f, 'POST /api/despacho/pedidos/47/preparado')).toHaveLength(1);
    });
});

// ====================================================================== E6-HU4
describe('E6-HU4 Consultar pedidos asignados', () => {
    it('CA1: lista los asignados con responsable, estado del despacho y contadores', async () => {
        montar('/despachador/pedidos/asignados', {
            'GET /api/despacho/pedidos?vista=asignados': lista([asignado(47, { preparado: true }), asignado(42, { dom: 2, clienteNombre: 'Jorge Ramírez' })])
        });
        expect(await screen.findByText('SF-1047')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Pedidos asignados' })).toBeInTheDocument();
        // El número va en su propio <span>: se compara el texto completo de cada tarjeta del resumen.
        const resumen = within(screen.getByRole('list', { name: 'Resumen de asignaciones' })).getAllByRole('listitem');
        expect(resumen.map((el) => el.textContent.replace(/\s+/g, ' ').trim())).toEqual(['2 Pedidos asignados', '0 Despachos confirmados']);
        const fila = document.querySelector('[data-pedido="SF-1047"]');
        expect(within(fila).getByText('Carlos Ruiz')).toBeInTheDocument();
        expect(within(fila).getByText('Preparado')).toBeInTheDocument();
        expect(within(document.querySelector('[data-pedido="SF-1042"]')).getByText('En preparación')).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: /Ver detalle/ })).toHaveLength(2);
    });

    it('CA2: sin pedidos asignados muestra "No hay pedidos asignados por el momento"', async () => {
        montar('/despachador/pedidos/asignados', { 'GET /api/despacho/pedidos?vista=asignados': lista([]) });
        expect(await screen.findByText('No hay pedidos asignados por el momento')).toBeInTheDocument();
    });

    it('CA3: "Ver detalle" muestra productos, cantidades, cliente, dirección, domiciliario, pago y estado', async () => {
        montar('/despachador/pedidos/asignados', {
            'GET /api/despacho/pedidos?vista=asignados': lista([asignado(47)]),
            'GET /api/despacho/pedidos/47': { json: { pedido: asignado(47) } }
        });
        await userEvent.click(await screen.findByRole('link', { name: 'Ver detalle del pedido SF-1047' }));
        expect(await screen.findByRole('heading', { name: 'Detalle del pedido' })).toBeInTheDocument();
        expect(screen.getByText('Tomate chonto')).toBeInTheDocument();
        expect(screen.getByText('2 lb × $5.000')).toBeInTheDocument();
        expect(screen.getByText('Lucía Martínez')).toBeInTheDocument();
        expect(screen.getByText('Carrera 15 # 63-42, apto. 302')).toBeInTheDocument();
        const despacho = screen.getByRole('region', { name: 'Información del despacho' });
        expect(within(despacho).getByText('Carlos Ruiz')).toBeInTheDocument();
        const pago = screen.getByRole('region', { name: 'Información de pago' });
        expect(within(pago).getByText('Efectivo')).toBeInTheDocument();
        expect(within(pago).getByText('Pendiente de cobro')).toBeInTheDocument();
        expect(within(screen.getByRole('region', { name: 'Seguimiento del cliente' })).getByText('En preparación')).toBeInTheDocument();
    });

    it('CA4: pedido despachado → "Despachado", sigue consultable y no permite repetir el despacho', async () => {
        montar('/despachador/pedidos/asignados/47', { 'GET /api/despacho/pedidos/47': { json: { pedido: despachado(47) } } });
        expect(await screen.findByText(/Despachado · .* · No se permite repetir el despacho\./)).toBeInTheDocument();
        expect(screen.getByText('Carlos Ruiz notificado para recoger el pedido.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Despacho ya confirmado' })).toBeDisabled();
        expect(screen.queryByRole('button', { name: /Marcar como preparado/ })).not.toBeInTheDocument();
    });

    it('CA4: en la lista se identifica como "Despachado"', async () => {
        montar('/despachador/pedidos/asignados', { 'GET /api/despacho/pedidos?vista=asignados': lista([despachado(47)]) });
        const fila = await screen.findByText('SF-1047');
        expect(within(fila.closest('[data-pedido]')).getByText('Despachado')).toBeInTheDocument();
    });

    it('CA5: pedido cancelado → "Cancelado" y el despacho bloqueado', async () => {
        montar('/despachador/pedidos/asignados/47', { 'GET /api/despacho/pedidos/47': { json: { pedido: cancelado(47) } } });
        expect(await screen.findByText('Cancelado por el cliente · No se permite continuar el proceso de despacho.')).toBeInTheDocument();
        expect(screen.getByText('Bloqueado')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Pedido cancelado' })).toBeDisabled();
        expect(screen.queryByRole('button', { name: 'Confirmar despacho' })).not.toBeInTheDocument();
    });
});

// ====================================================================== acceso y navegación
describe('Acceso al módulo del despachador', () => {
    const rutasProtegidas = [
        { path: '/despachador/pedidos/pendientes', element: <RutaProtegida rolRequerido="despachador"><div>modulo-despacho</div></RutaProtegida> },
        { path: '/login', element: <div>pantalla-login</div> },
        { path: '/domiciliario/pedidos', element: <div>portal-domiciliario</div> }
    ];

    it('sin sesión redirige al login', () => {
        localStorage.clear();
        renderEnRutas(rutasProtegidas, '/despachador/pedidos/pendientes');
        expect(rutaActual()).toBe('/login');
    });

    it('un usuario de otro rol no entra al módulo del despachador', () => {
        ponerSesion(SESION_DOMICILIARIO);
        renderEnRutas(rutasProtegidas, '/despachador/pedidos/pendientes');
        expect(rutaActual()).toBe('/domiciliario/pedidos');
    });

    it('el login lleva al despachador a Pedidos → Pendientes', async () => {
        localStorage.clear();
        simularFetch({ 'POST /api/auth/login': { json: { success: true, token: 'T', usuario: { id: 1, correo: 'despacho@samifruver.com', nombre: 'Laura Gómez', rol: 'despachador' } } } });
        renderEnRutas([
            { path: '/login', element: <Login /> },
            { path: '/despachador/pedidos/pendientes', element: <div>pendientes</div> }
        ], '/login');
        await userEvent.type(screen.getByLabelText('Correo electrónico'), 'despacho@samifruver.com');
        await userEvent.type(screen.getByLabelText('Contraseña'), 'despacho123');
        await userEvent.click(screen.getByRole('button', { name: /ingresar/i }));
        await waitFor(() => expect(rutaActual()).toBe('/despachador/pedidos/pendientes'));
        expect(obtenerSesion().rol).toBe('despachador');
    });

    it('el layout muestra el menú del despachador y las tres pestañas', async () => {
        simularFetch({ 'GET /api/despacho/pedidos?vista=pendientes': lista([]) });
        renderEnRutas([
            { path: '/despachador/*', element: <DespachadorLayout /> }
        ], '/despachador/pedidos/pendientes');
        expect(screen.getByText('Mi espacio')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Pedidos' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Mi perfil' })).toBeInTheDocument();
        expect(screen.getAllByText('Despachador').length).toBeGreaterThan(0);
    });
});

// ====================================================================== integración con la Épica 5
describe('Integración con el portal del domiciliario (E5)', () => {
    it('cuando el despachador confirma el despacho, el domiciliario recibe "Pedido listo para recoger"', async () => {
        ponerSesion(SESION_DOMICILIARIO);
        vi.stubEnv('VITE_DOMICILIARIO_POLL_MS', '50');
        const antes = asignado(47, { preparado: true });
        const despues = despachado(47);
        let llamadas = 0;
        simularFetch({
            'GET /api/domicilios/pedidos?vista=activos': () => ({
                json: { pedidos: [++llamadas === 1 ? antes : despues], resumen: { porRecoger: 1, enCamino: 0, entregadosHoy: 0 }, total: 1 }
            })
        });
        renderEnRutas([
            { path: '/domiciliario/pedidos', element: <DomiciliarioAvisosProvider><MisPedidos /></DomiciliarioAvisosProvider> }
        ], '/domiciliario/pedidos');
        await screen.findByText('#SF-1047');
        expect(await screen.findByText('Pedido listo para recoger', {}, { timeout: 3000 })).toBeInTheDocument();
        expect(screen.getByText('El despachador confirmó el despacho. Ya puedes iniciar la entrega.')).toBeInTheDocument();
    });
});
