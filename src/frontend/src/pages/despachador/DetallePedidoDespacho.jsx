// src/pages/despachador/DetallePedidoDespacho.jsx — Épica 6: detalle del pedido para el despachador
//   E6-HU4-CA3 ver detalle · E6-HU3-CA2/CA3 avisos y botón deshabilitado · E6-HU4-CA4/CA5 despachado / cancelado
// La ruta lleva la pestaña de origen (/despachador/pedidos/:origen/:id) para resaltarla y volver a ella.
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PackageCheck } from 'lucide-react';
import { Franja } from '../../components/pedidos/Estados';
import { PestanasDespacho } from '../../components/despachador/PiezasDespacho';
import ModalAsignarDomiciliario from '../../components/despachador/ModalAsignarDomiciliario';
import ModalConfirmarDespacho from '../../components/despachador/ModalConfirmarDespacho';
import { resolverImagen, alFallarImagen } from '../../utils/imagenes';
import {
    obtenerPedidoDespacho, marcarPreparadoDespacho, PESTANAS,
    MSJ_ASIGNADO, MSJ_DESPACHADO, MSJ_SIN_DOMICILIARIO, MSJ_NO_PREPARADO, MSJ_LISTO_DESPACHO,
    MSJ_PREPARADO, MSJ_ERROR_PREPARADO, MSJ_CANCELADO_DETALLE, SEGUIMIENTO_CLIENTE,
    cop, copCorto, detalleItem, etiquetaPago, etiquetaEstadoPago, fechaHoraDespacho, fechaLargaHora12, zonaDe
} from '../../utils/despacho';
import '../../styles/variables.css';
import '../../styles/pedidos.css';
import '../../styles/domicilios.css';
import '../../styles/despacho.css';

const ETIQUETA_PREPARACION = { preparado: 'Preparado', en_preparacion: 'En preparación', cancelado: 'Cancelado' };
const ETIQUETA_DESPACHO = { pendiente: 'Pendiente', despachado: 'Despachado', bloqueado: 'Bloqueado' };

function Fila({ etiqueta, children }) {
    return (
        <div className="des-dato">
            <span>{etiqueta}</span>
            <strong>{children}</strong>
        </div>
    );
}

// Franja principal según la situación del pedido (en el orden en que la muestran los mockups).
function avisoPrincipal(p) {
    const d = p.despacho || {};
    if (p.estado === 'cancelado') return { tipo: 'error', texto: MSJ_CANCELADO_DETALLE };
    if (p.despachadoEn) return { tipo: 'exito', texto: `Despachado · ${fechaHoraDespacho(p.despachadoEn)} · No se permite repetir el despacho.` };
    if (!p.domiciliario) return { tipo: 'error', texto: MSJ_SIN_DOMICILIARIO };
    if (d.preparacion !== 'preparado') return { tipo: 'error', texto: MSJ_NO_PREPARADO };
    if (d.listoParaDespacho) return { tipo: 'exito', texto: MSJ_LISTO_DESPACHO };
    return null;
}

function DetallePedidoDespacho() {
    const { origen, id } = useParams();
    const navigate = useNavigate();
    const pestana = PESTANAS.find((p) => p.clave === origen) || PESTANAS[0];
    const [pedido, setPedido] = useState(null);
    const [errorCarga, setErrorCarga] = useState('');
    const [aviso, setAviso] = useState(null);           // resultado de la última acción
    const [preparando, setPreparando] = useState(false);
    const [modalAsignar, setModalAsignar] = useState(false);
    const [modalDespacho, setModalDespacho] = useState(false);

    const cargar = useCallback(async () => {
        const r = await obtenerPedidoDespacho(id);
        if (r.ok) { setPedido(r.data.pedido); setErrorCarga(''); return; }
        setErrorCarga(r.data.mensaje || r.mensaje || 'No se pudo cargar el pedido.');
    }, [id]);
    useEffect(() => { cargar(); }, [cargar]);

    const volver = pestana.ruta;

    const marcarPreparado = async () => {
        if (preparando) return;
        setPreparando(true);
        setAviso(null);
        const r = await marcarPreparadoDespacho(pedido.id);
        setPreparando(false);
        if (r.ok && r.data.pedido) {
            setPedido(r.data.pedido);
            setAviso({ tipo: 'exito', texto: MSJ_PREPARADO });
        } else {
            setAviso({ tipo: 'error', texto: r.red || r.status >= 500 || !r.data.mensaje ? MSJ_ERROR_PREPARADO : r.data.mensaje });
            if (r.status === 409) cargar();
        }
    };

    const alAsignar = () => {
        setModalAsignar(false);
        navigate('/despachador/pedidos/asignados', { state: { aviso: { tipo: 'exito', texto: MSJ_ASIGNADO } } });
    };
    const alDespachar = (respuesta) => {
        setModalDespacho(false);
        const p = respuesta.pedido;
        const texto = `${MSJ_DESPACHADO} · ${fechaHoraDespacho(p.despachadoEn)} · ${p.domiciliario?.nombre || 'El domiciliario'} notificado para recoger.`;
        navigate('/despachador/pedidos/asignados', { state: { aviso: { tipo: 'exito', texto } } });
    };

    const migas = (
        <nav className="dom-migas" aria-label="Ruta de navegación">
            <Link to="/despachador">Inicio</Link> / <Link to="/despachador/pedidos">Pedidos</Link> / <Link to={volver}>{pestana.texto}</Link> / Detalle del pedido
        </nav>
    );

    if (!pedido) {
        return (
            <div className="dom-pagina des-pagina">
                {migas}
                {errorCarga ? (
                    <>
                        <Franja tipo="error">{errorCarga}</Franja>
                        <Link to={volver} className="des-boton des-boton-borde">Volver a pedidos</Link>
                    </>
                ) : <p className="dom-cargando">Cargando el pedido…</p>}
            </div>
        );
    }

    const d = pedido.direccion || {};
    const despacho = pedido.despacho || {};
    const dom = pedido.domiciliario;
    const cancelado = pedido.estado === 'cancelado';
    const principal = avisoPrincipal(pedido);
    const textoSeguimiento = pedido.despachadoEn && pedido.estado === 'preparacion'
        ? `El despacho interno ya fue confirmado. El estado cambiará a "En camino" solo cuando ${dom?.nombre || 'el domiciliario'} seleccione "Iniciar entrega" en su módulo.`
        : 'El estado del cliente es independiente del despacho interno.';

    // Botón principal (abajo a la derecha), según el mockup de cada situación.
    let accion;
    if (cancelado) accion = <button type="button" className="des-boton des-boton-apagado" disabled>Pedido cancelado</button>;
    else if (pedido.despachadoEn) accion = <button type="button" className="des-boton des-boton-apagado" disabled>Despacho ya confirmado</button>;
    else if (despacho.listoParaDespacho && origen === 'despacho') {
        accion = <button type="button" className="des-boton des-boton-primario" onClick={() => setModalDespacho(true)}>Confirmar despacho</button>;
    } else if (despacho.listoParaDespacho) {
        accion = <Link to="/despachador/pedidos/despacho" className="des-boton des-boton-primario">Ir a Despacho de pedidos</Link>;
    } else {
        // E6-HU3 CA2 / CA3: botón deshabilitado y el motivo en la franja superior.
        accion = (
            <button type="button" className="des-boton des-boton-apagado" disabled aria-describedby="des-aviso-principal">
                Confirmar despacho
            </button>
        );
    }

    return (
        <div className="dom-pagina des-pagina">
            {migas}
            <div className="des-encabezado">
                <div>
                    <h1 className="dom-titulo">Detalle del pedido</h1>
                    <p className="dom-subtitulo des-subtitulo">Pedido {pedido.numero} · {fechaLargaHora12(pedido.creadoEn)}</p>
                </div>
                <Link to={volver} className="des-boton des-boton-borde">Volver a pedidos</Link>
            </div>

            <PestanasDespacho activa={pestana.clave} />

            {aviso && <Franja tipo={aviso.tipo} className="des-franja" onCerrar={() => setAviso(null)}>{aviso.texto}</Franja>}
            {principal && (
                <div id="des-aviso-principal">
                    <Franja tipo={principal.tipo} className="des-franja">{principal.texto}</Franja>
                </div>
            )}

            <div className="des-detalle">
                <div className="des-detalle-col">
                    <section className="des-tarjeta" aria-label="Productos del pedido">
                        <h2 className="des-tarjeta-titulo">Productos del pedido</h2>
                        <ul className="des-productos">
                            {(pedido.items || []).map((i) => (
                                <li key={i.id} className="des-producto">
                                    <img src={resolverImagen(i.imagen)} alt="" className="des-producto-img" onError={alFallarImagen} />
                                    <span className="des-producto-info">
                                        <strong>{i.nombre}</strong>
                                        <span>{detalleItem(i)}</span>
                                    </span>
                                    <strong className="des-producto-total">{cop(i.subtotal)}</strong>
                                </li>
                            ))}
                        </ul>
                        <div className="des-total">
                            <span>
                                <strong>Total del pedido</strong>
                                <small>Incluye {cop(pedido.domicilio)} de domicilio</small>
                            </span>
                            <strong className="des-total-valor">{cop(pedido.total)}</strong>
                        </div>
                    </section>

                    <section className="des-tarjeta" aria-label="Seguimiento del cliente">
                        <h2 className="des-tarjeta-titulo">Seguimiento del cliente</h2>
                        <p className={`des-seguimiento${cancelado ? ' cancelado' : ''}`}>{SEGUIMIENTO_CLIENTE[pedido.estado] || pedido.estado}</p>
                        <p className="des-tarjeta-nota">{textoSeguimiento}</p>
                    </section>

                    {despacho.puedeAsignar && (
                        <div className="des-detalle-acciones-izq">
                            <button type="button" className="des-boton des-boton-primario" onClick={() => setModalAsignar(true)}>Asignar domiciliario</button>
                        </div>
                    )}
                </div>

                <div className="des-detalle-col">
                    <section className="des-tarjeta" aria-label="Datos del cliente y entrega">
                        <h2 className="des-tarjeta-titulo">Datos del cliente y entrega</h2>
                        <p className="des-linea-fuerte">{pedido.clienteNombre || d.nombre}</p>
                        <p className="des-linea">{pedido.clienteTelefono || d.telefono}</p>
                        <p className="des-linea-fuerte">{d.linea}</p>
                        <p className="des-linea des-linea-suave">{zonaDe(d)}</p>
                        {d.indicaciones && <p className="des-linea des-linea-suave">Indicaciones: {d.indicaciones}</p>}
                    </section>

                    <section className="des-tarjeta" aria-label="Información del despacho">
                        <h2 className="des-tarjeta-titulo">Información del despacho</h2>
                        <Fila etiqueta="Domiciliario">{dom?.nombre || 'Sin asignar'}</Fila>
                        <Fila etiqueta="Preparación">{ETIQUETA_PREPARACION[despacho.preparacion] || '—'}</Fila>
                        <Fila etiqueta="Despacho">{ETIQUETA_DESPACHO[despacho.estado] || '—'}</Fila>
                        {pedido.despachadoEn && (
                            <>
                                <p className="des-linea des-linea-suave">{fechaHoraDespacho(pedido.despachadoEn)}</p>
                                <p className="des-notificado">{dom?.nombre} notificado para recoger el pedido.</p>
                            </>
                        )}
                        {despacho.puedeMarcarPreparado && (
                            <div className="des-preparar">
                                <button type="button" className="des-boton des-boton-borde des-boton-bloque" onClick={marcarPreparado} disabled={preparando}>
                                    <PackageCheck size={16} aria-hidden="true" />
                                    {preparando ? 'Guardando…' : 'Marcar como preparado'}
                                </button>
                                <p className="des-tarjeta-nota">Confírmalo cuando el pedido esté empacado y listo para entregar al domiciliario.</p>
                            </div>
                        )}
                    </section>

                    <section className="des-tarjeta" aria-label="Información de pago">
                        <h2 className="des-tarjeta-titulo">Información de pago</h2>
                        <Fila etiqueta="Método">{etiquetaPago(pedido.metodoPago)}</Fila>
                        <Fila etiqueta="Estado">{etiquetaEstadoPago(pedido)}</Fila>
                        {pedido.metodoPago === 'efectivo' && (
                            <p className="des-linea des-linea-suave">Cobrar al entregar: {cop(pedido.total)}</p>
                        )}
                        {pedido.metodoPago !== 'efectivo' && pedido.pagoDetalle && (
                            <p className="des-linea des-linea-suave">{pedido.pagoDetalle} · {copCorto(pedido.total)}</p>
                        )}
                    </section>

                    <div className="des-detalle-acciones">{accion}</div>
                </div>
            </div>

            {modalAsignar && (
                <ModalAsignarDomiciliario
                    pedido={pedido}
                    onCerrar={() => { setModalAsignar(false); cargar(); }}
                    onAsignado={alAsignar}
                    onVerAsignado={(p) => { setModalAsignar(false); navigate(`/despachador/pedidos/asignados/${p.id}`); }}
                />
            )}
            {modalDespacho && (
                <ModalConfirmarDespacho pedido={pedido} onCerrar={() => setModalDespacho(false)} onDespachado={alDespachar} />
            )}
        </div>
    );
}

export default DetallePedidoDespacho;
