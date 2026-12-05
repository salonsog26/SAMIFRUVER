// src/pages/despachador/PedidosDespacho.jsx — Épica 6: Login → Inicio → Pedidos
//   vista "pendientes": E6-HU1 Consultar pedidos pendientes (+ E6-HU2 Asignar domiciliario)
//   vista "asignados":  E6-HU4 Consultar pedidos asignados
//   vista "despacho":   E6-HU3 Despachar el pedido
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { Search, ChevronDown } from 'lucide-react';
import { Franja } from '../../components/pedidos/Estados';
import { PestanasDespacho, InsigniaEtapa, VacioDespacho } from '../../components/despachador/PiezasDespacho';
import ModalAsignarDomiciliario from '../../components/despachador/ModalAsignarDomiciliario';
import ModalConfirmarDespacho from '../../components/despachador/ModalConfirmarDespacho';
import {
    listarPedidosDespacho, obtenerPedidoDespacho,
    MSJ_SIN_PENDIENTES, MSJ_SIN_PENDIENTES_DETALLE, MSJ_SIN_ASIGNADOS, MSJ_SIN_ASIGNADOS_DETALLE,
    MSJ_SIN_DESPACHO, MSJ_SIN_DESPACHO_DETALLE, MSJ_NUEVO_PEDIDO, MSJ_PEDIDO_CANCELADO,
    MSJ_ASIGNADO, MSJ_DESPACHADO,
    cop, copCorto, etiquetaPago, fechaHoraLista, fechaHoraDespacho, zonaDe, coincideBusqueda,
    diaBogota, hoyBogota, etiquetaDia
} from '../../utils/despacho';
import '../../styles/variables.css';
import '../../styles/pedidos.css';
import '../../styles/domicilios.css';
import '../../styles/despacho.css';

const intervaloPoll = () => Number(import.meta.env.VITE_DESPACHO_POLL_MS) || 15000; // detecta pedidos nuevos y cancelaciones
const POR_PAGINA = 10;

const CONFIG = {
    pendientes: {
        titulo: 'Pedidos pendientes',
        subtitulo: 'Consulta los pedidos confirmados y asigna un responsable de entrega.',
        migas: 'Pendientes',
        colFecha: 'Pedido / fecha',
        colTercera: 'Total / pago',
        buscador: 'Buscar por número de pedido o cliente',
        nota: 'Solo pedidos confirmados sin domiciliario asignado.',
        vacio: [MSJ_SIN_PENDIENTES, MSJ_SIN_PENDIENTES_DETALLE],
        fechaPorDefecto: () => ''          // los pendientes de días anteriores no se ocultan
    },
    asignados: {
        titulo: 'Pedidos asignados',
        subtitulo: 'Revisa el responsable, la preparación y el despacho de cada pedido.',
        migas: 'Asignados',
        colFecha: 'Pedido / asignación',
        colTercera: 'Responsable / estado',
        buscador: 'Buscar por número, cliente o domiciliario',
        nota: 'El despacho interno no inicia la entrega al cliente.',
        vacio: [MSJ_SIN_ASIGNADOS, MSJ_SIN_ASIGNADOS_DETALLE],
        fechaPorDefecto: hoyBogota         // historial del día, como en el mockup
    },
    despacho: {
        titulo: 'Despacho de pedidos',
        subtitulo: 'Confirma la entrega de los pedidos preparados al domiciliario asignado.',
        migas: 'Despacho de pedidos',
        colFecha: 'Pedido / fecha',
        colTercera: 'Responsable / estado',
        buscador: 'Buscar por número de pedido o cliente',
        nota: 'Solo pedidos preparados con domiciliario asignado.',
        vacio: [MSJ_SIN_DESPACHO, MSJ_SIN_DESPACHO_DETALLE],
        fechaPorDefecto: () => ''
    }
};

const fechaDe = (vista, p) => (vista === 'asignados' ? p.asignadoEn || p.creadoEn : p.creadoEn);
const plural = (n) => `${n} ${n === 1 ? 'pedido' : 'pedidos'}`;

function CeldaCliente({ pedido }) {
    const d = pedido.direccion || {};
    return (
        <div className="des-celda">
            <strong className="des-celda-principal">{pedido.clienteNombre || d.nombre}</strong>
            <span className="des-celda-secundaria">{d.linea}</span>
            <span className="des-celda-terciaria">{zonaDe(d)}</span>
        </div>
    );
}

function CeldaResponsable({ pedido }) {
    return (
        <div className="des-celda">
            <strong className="des-celda-principal">{pedido.domiciliario?.nombre || 'Sin asignar'}</strong>
            <InsigniaEtapa etapa={pedido.despacho?.etapa} />
            <span className="des-celda-terciaria">{copCorto(pedido.total)} · {etiquetaPago(pedido.metodoPago)}</span>
        </div>
    );
}

function PedidosDespacho({ vista = 'pendientes' }) {
    const cfg = CONFIG[vista];
    const navigate = useNavigate();
    const location = useLocation();
    const { agregarAviso } = useOutletContext() || {};
    const [searchParams, setSearchParams] = useSearchParams();
    const busqueda = searchParams.get('busqueda') || '';

    const [pedidos, setPedidos] = useState(null);          // null = cargando
    const [error, setError] = useState('');
    const [franjas, setFranjas] = useState(() => (location.state?.aviso ? [{ id: 'inicial', ...location.state.aviso }] : []));
    const [nuevos, setNuevos] = useState(() => new Set());
    const [fecha, setFecha] = useState(cfg.fechaPorDefecto);
    const [pago, setPago] = useState('');
    const [pagina, setPagina] = useState(1);
    const [modalAsignar, setModalAsignar] = useState(null);
    const [modalDespacho, setModalDespacho] = useState(null);
    const conocidos = useRef(null);                        // Set de ids de la última carga

    const agregarFranja = useCallback((tipo, texto) => {
        setFranjas((prev) => [{ id: `${Date.now()}-${Math.random()}`, tipo, texto }, ...prev].slice(0, 3));
    }, []);

    const cargar = useCallback(async () => {
        const r = await listarPedidosDespacho(vista);
        if (!r.ok) {
            setError(r.data.mensaje || r.mensaje || 'No se pudo cargar los pedidos.');
            setPedidos((prev) => prev || []);
            return;
        }
        const lista = r.data.pedidos || [];
        setPedidos(lista);
        setError('');

        // E6-HU1 CA3 / CA4: pedidos nuevos y cancelaciones detectados por sondeo.
        if (vista === 'pendientes' && conocidos.current !== null) {
            const actuales = new Set(lista.map((p) => p.id));
            for (const p of lista) {
                if (!conocidos.current.has(p.id)) {
                    setNuevos((s) => new Set(s).add(p.id));
                    agregarFranja('exito', MSJ_NUEVO_PEDIDO(p.numero));
                    if (agregarAviso) agregarAviso({ tipo: 'nuevo', pedidoId: p.id });
                }
            }
            for (const id of conocidos.current) {
                if (actuales.has(id)) continue;
                // Salió de pendientes: si fue por cancelación del cliente se avisa (si fue asignado, no).
                const d = await obtenerPedidoDespacho(id);
                if (d.ok && d.data.pedido?.estado === 'cancelado') {
                    agregarFranja('error', MSJ_PEDIDO_CANCELADO(d.data.pedido.numero));
                    if (agregarAviso) agregarAviso({ tipo: 'cancelado', pedidoId: id });
                }
            }
        }
        conocidos.current = new Set(lista.map((p) => p.id));
    }, [vista, agregarFranja, agregarAviso]);

    useEffect(() => { cargar(); }, [cargar]);
    useEffect(() => {
        const t = setInterval(cargar, intervaloPoll());
        return () => clearInterval(t);
    }, [cargar]);

    // Filtros: búsqueda, fecha y método de pago.
    const lista = pedidos || [];
    const filtrados = useMemo(() => lista.filter((p) =>
        coincideBusqueda(p, busqueda)
        && (!fecha || diaBogota(fechaDe(vista, p)) === fecha)
        && (!pago || p.metodoPago === pago)
    ), [lista, busqueda, fecha, pago, vista]);
    const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
    const paginaActual = Math.min(pagina, totalPaginas);
    const visibles = filtrados.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA);
    const hayFiltros = Boolean(busqueda) || fecha !== cfg.fechaPorDefecto() || Boolean(pago);
    const sinPedidos = pedidos !== null && filtrados.length === 0 && !hayFiltros;
    // Contadores de Asignados: siguen los filtros (por defecto, los pedidos asignados hoy).
    const resumen = { asignados: filtrados.length, despachados: filtrados.filter((p) => p.despachadoEn).length };

    const cambiarBusqueda = (valor) => {
        setPagina(1);
        const nuevo = new URLSearchParams(searchParams);
        if (valor) nuevo.set('busqueda', valor); else nuevo.delete('busqueda');
        setSearchParams(nuevo, { replace: true });
    };
    const limpiar = () => {
        setFecha(cfg.fechaPorDefecto());
        setPago('');
        setPagina(1);
        setSearchParams({}, { replace: true });
    };

    const alAsignar = () => {
        setModalAsignar(null);
        navigate('/despachador/pedidos/asignados', { state: { aviso: { tipo: 'exito', texto: MSJ_ASIGNADO } } });
    };
    const alDespachar = (respuesta) => {
        setModalDespacho(null);
        const p = respuesta.pedido;
        const texto = `${MSJ_DESPACHADO} · ${fechaHoraDespacho(p.despachadoEn)} · ${p.domiciliario?.nombre || 'El domiciliario'} notificado para recoger.`;
        navigate('/despachador/pedidos/asignados', { state: { aviso: { tipo: 'exito', texto } } });
    };

    const rutaDetalle = (p) => `/despachador/pedidos/${vista}/${p.id}`;

    return (
        <div className="dom-pagina des-pagina">
            <nav className="dom-migas" aria-label="Ruta de navegación">
                <Link to="/despachador">Inicio</Link> / <Link to="/despachador/pedidos">Pedidos</Link> / {cfg.migas}
            </nav>
            <div className="des-encabezado">
                <div>
                    <h1 className="dom-titulo">{cfg.titulo}</h1>
                    <p className="dom-subtitulo des-subtitulo">{cfg.subtitulo}</p>
                </div>
                <span className="des-contador" aria-live="polite">{plural(filtrados.length)}</span>
            </div>

            <PestanasDespacho />

            {franjas.map((f) => (
                <Franja key={f.id} tipo={f.tipo} className="des-franja" onCerrar={() => setFranjas((prev) => prev.filter((x) => x.id !== f.id))}>
                    {f.texto}
                </Franja>
            ))}
            {error && <Franja tipo="error" className="des-franja">{error}</Franja>}

            {vista === 'asignados' && (
                <div className="des-stats" role="list" aria-label="Resumen de asignaciones">
                    <div className="des-stat" role="listitem">
                        <span className="des-stat-numero">{resumen.asignados ?? 0}</span> Pedidos asignados
                    </div>
                    <div className="des-stat" role="listitem">
                        <span className="des-stat-numero">{resumen.despachados ?? 0}</span> Despachos confirmados
                    </div>
                </div>
            )}

            <div className="des-herramientas">
                <label className="des-buscador">
                    <Search size={16} aria-hidden="true" />
                    <input
                        type="search"
                        value={busqueda}
                        onChange={(e) => cambiarBusqueda(e.target.value)}
                        placeholder={cfg.buscador}
                        aria-label={cfg.buscador}
                    />
                </label>
                <label className="des-chip des-chip-fecha" title="Filtrar por fecha">
                    <span>{etiquetaDia(fecha)}</span>
                    <input
                        type="date"
                        value={fecha}
                        onChange={(e) => { setFecha(e.target.value); setPagina(1); }}
                        aria-label="Filtrar por fecha"
                    />
                </label>
                {vista === 'pendientes' && (
                    <label className="des-chip des-chip-select">
                        <select value={pago} onChange={(e) => { setPago(e.target.value); setPagina(1); }} aria-label="Filtrar por método de pago">
                            <option value="">Todos los pagos</option>
                            <option value="tarjeta">Tarjeta</option>
                            <option value="mercadopago">Mercado Pago</option>
                            <option value="efectivo">Efectivo</option>
                        </select>
                        <ChevronDown size={14} aria-hidden="true" />
                    </label>
                )}
                {hayFiltros && <button type="button" className="des-chip" onClick={limpiar}>Limpiar</button>}
            </div>

            {pedidos === null && !error && <p className="dom-cargando">Cargando pedidos…</p>}

            {sinPedidos && <VacioDespacho titulo={cfg.vacio[0]} texto={cfg.vacio[1]} onActualizar={cargar} />}

            {pedidos !== null && !sinPedidos && (
                <div className={`des-tabla des-tabla-${vista}`}>
                    <div className="des-tabla-cabecera" aria-hidden="true">
                        <span>{cfg.colFecha}</span>
                        <span>Cliente y entrega</span>
                        <span>{cfg.colTercera}</span>
                        <span />
                    </div>
                    {visibles.length === 0 && <p className="des-tabla-vacia">Ningún pedido coincide con los filtros.</p>}
                    {visibles.map((p) => (
                        <article key={p.id} className={`des-fila${nuevos.has(p.id) ? ' nuevo' : ''}`} data-pedido={p.numero}>
                            <div className="des-celda">
                                <strong className="des-numero">{p.numero}</strong>
                                <span className="des-celda-terciaria">{fechaHoraLista(fechaDe(vista, p))}</span>
                                {nuevos.has(p.id) && <span className="des-insignia des-insignia-verde">Nuevo</span>}
                            </div>
                            <CeldaCliente pedido={p} />
                            {vista === 'pendientes' ? (
                                <div className="des-celda">
                                    <strong className="des-celda-principal des-celda-total">{cop(p.total)}</strong>
                                    <span className="des-celda-terciaria">{etiquetaPago(p.metodoPago)}</span>
                                </div>
                            ) : <CeldaResponsable pedido={p} />}
                            <div className="des-acciones">
                                {vista === 'pendientes' && (
                                    <button type="button" className="des-boton des-boton-primario des-boton-fila" onClick={() => setModalAsignar(p)}>
                                        Asignar domiciliario
                                    </button>
                                )}
                                {vista === 'despacho' && (
                                    <button type="button" className="des-boton des-boton-primario des-boton-fila" onClick={() => setModalDespacho(p)}>
                                        Confirmar despacho
                                    </button>
                                )}
                                {vista !== 'pendientes' && (
                                    <Link to={rutaDetalle(p)} className="des-boton des-boton-borde des-boton-fila" aria-label={`Ver detalle del pedido ${p.numero}`}>
                                        Ver detalle
                                    </Link>
                                )}
                            </div>
                        </article>
                    ))}
                    <div className="des-tabla-pie">
                        <span>Mostrando {visibles.length} de {plural(filtrados.length)}</span>
                        <span className="des-paginacion">
                            {totalPaginas > 1 && (
                                <button type="button" onClick={() => setPagina(paginaActual - 1)} disabled={paginaActual === 1} aria-label="Página anterior">‹</button>
                            )}
                            Página {paginaActual} de {totalPaginas}
                            {totalPaginas > 1 && (
                                <button type="button" onClick={() => setPagina(paginaActual + 1)} disabled={paginaActual === totalPaginas} aria-label="Página siguiente">›</button>
                            )}
                        </span>
                    </div>
                </div>
            )}

            <p className="des-nota">{cfg.nota}</p>

            {modalAsignar && (
                <ModalAsignarDomiciliario
                    pedido={modalAsignar}
                    onCerrar={() => { setModalAsignar(null); cargar(); }}
                    onAsignado={alAsignar}
                    onVerAsignado={(p) => navigate(`/despachador/pedidos/asignados/${p.id}`)}
                />
            )}
            {modalDespacho && (
                <ModalConfirmarDespacho pedido={modalDespacho} onCerrar={() => setModalDespacho(null)} onDespachado={alDespachar} />
            )}
        </div>
    );
}

export default PedidosDespacho;
