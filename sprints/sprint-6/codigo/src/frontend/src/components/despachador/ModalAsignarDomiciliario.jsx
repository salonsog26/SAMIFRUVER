// src/components/despachador/ModalAsignarDomiciliario.jsx — E6-HU2 Asignar domiciliario
// Estados del mockup: selección (lista con Disponible / No disponible), domiciliario elegido, campo obligatorio,
// sin disponibilidad, pedido ya asignado y error al asignar.
import React, { useEffect, useState } from 'react';
import { X, ChevronDown, Info, CircleAlert } from 'lucide-react';
import useFocoModal from '../../utils/useFocoModal';
import {
    listarDomiciliariosDespacho, asignarDomiciliarioDespacho,
    MSJ_SIN_DISPONIBLES, MSJ_SELECCIONE, MSJ_YA_ASIGNADO, MSJ_ERROR_ASIGNAR
} from '../../utils/despacho';
import { ResumenPedido } from './PiezasDespacho';

function AvisoModal({ tipo = 'error', children }) {
    const Icono = tipo === 'error' ? CircleAlert : Info;
    return (
        <div className={`des-aviso des-aviso-${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
            <Icono size={15} aria-hidden="true" />
            <span>{children}</span>
        </div>
    );
}

function ModalAsignarDomiciliario({ pedido, onCerrar, onAsignado, onVerAsignado }) {
    const dialogoRef = useFocoModal();
    const [domiciliarios, setDomiciliarios] = useState(null);   // null = cargando
    const [seleccion, setSeleccion] = useState(null);
    const [abierta, setAbierta] = useState(true);               // lista desplegada como en el mockup
    const [faltaSeleccion, setFaltaSeleccion] = useState(false);
    const [error, setError] = useState('');                     // error de servidor / conexión / negocio
    const [yaAsignado, setYaAsignado] = useState(pedido.domiciliario ? pedido : null);
    const [enviando, setEnviando] = useState(false);

    const cargar = async () => {
        const r = await listarDomiciliariosDespacho();
        if (r.ok) setDomiciliarios(r.data.domiciliarios || []);
        else { setDomiciliarios([]); setError(MSJ_ERROR_ASIGNAR); }
    };
    useEffect(() => { if (!pedido.domiciliario) cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Esc cierra el diálogo (salvo mientras se guarda).
    useEffect(() => {
        const alTeclear = (e) => { if (e.key === 'Escape' && !enviando) onCerrar(); };
        document.addEventListener('keydown', alTeclear);
        return () => document.removeEventListener('keydown', alTeclear);
    }, [enviando, onCerrar]);

    const lista = domiciliarios || [];
    const sinDisponibles = domiciliarios !== null && !error && !lista.some((d) => d.disponible);
    const elegido = lista.find((d) => d.id === seleccion) || null;

    const elegir = (d) => {
        if (!d.disponible) return;
        setSeleccion(d.id);
        setFaltaSeleccion(false);
        setError('');
        setAbierta(false);
    };

    const asignar = async () => {
        if (enviando) return;
        if (!elegido) { setFaltaSeleccion(true); setAbierta(true); return; }   // CA3
        setEnviando(true);
        setError('');
        const r = await asignarDomiciliarioDespacho(pedido.id, elegido.id);
        setEnviando(false);
        if (r.ok && r.data.pedido) { onAsignado(r.data.pedido); return; }         // CA1
        if (r.status === 409 && r.data.mensaje === MSJ_YA_ASIGNADO) {            // CA4
            setYaAsignado(r.data.pedido || pedido);
            return;
        }
        if (r.status === 409 && r.data.mensaje === MSJ_SIN_DISPONIBLES) { await cargar(); return; } // CA2
        if (r.status === 400 && r.data.mensaje === MSJ_SELECCIONE) { setFaltaSeleccion(true); return; }
        // CA5: conexión o servidor → no se modifica nada. Otros rechazos (cancelado, ocupado) muestran el motivo.
        setError(r.red || r.status >= 500 || !r.data.mensaje ? MSJ_ERROR_ASIGNAR : r.data.mensaje);
        if (r.status === 409) cargar();
    };

    const nombreAsignado = yaAsignado?.domiciliario?.nombre || '';
    const errorServidor = error === MSJ_ERROR_ASIGNAR;

    return (
        <div className="modal-overlay des-overlay" onClick={enviando ? undefined : onCerrar}>
            <div
                ref={dialogoRef}
                className="des-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="des-modal-asignar"
                tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="des-modal-cabecera">
                    <h2 id="des-modal-asignar" className="des-modal-titulo">Asignar domiciliario</h2>
                    <button type="button" className="des-modal-cerrar" aria-label="Cerrar" onClick={onCerrar} disabled={enviando}><X size={14} /></button>
                </div>
                <p className="des-modal-subtitulo">Selecciona el domiciliario responsable de entregar este pedido.</p>

                <ResumenPedido pedido={pedido} />

                {yaAsignado && <AvisoModal>{MSJ_YA_ASIGNADO}</AvisoModal>}
                {!yaAsignado && error && <AvisoModal>{error}</AvisoModal>}

                <div className="des-campo">
                    <span className="des-campo-etiqueta" id="des-etiqueta-dom">Domiciliario *</span>
                    {yaAsignado ? (
                        <button type="button" className="des-select" disabled aria-labelledby="des-etiqueta-dom">
                            <span>{nombreAsignado}</span><ChevronDown size={16} aria-hidden="true" />
                        </button>
                    ) : sinDisponibles ? (
                        <button type="button" className="des-select" disabled aria-labelledby="des-etiqueta-dom">
                            <span className="des-select-placeholder">Sin disponibilidad</span><ChevronDown size={16} aria-hidden="true" />
                        </button>
                    ) : (
                        <>
                            <button
                                type="button"
                                className={`des-select${faltaSeleccion ? ' con-error' : ''}`}
                                aria-haspopup="listbox"
                                aria-expanded={abierta}
                                aria-invalid={faltaSeleccion || undefined}
                                aria-labelledby="des-etiqueta-dom"
                                onClick={() => setAbierta((a) => !a)}
                                disabled={domiciliarios === null}
                            >
                                <span className={elegido ? '' : 'des-select-placeholder'}>
                                    {domiciliarios === null ? 'Cargando domiciliarios…' : elegido ? elegido.nombre : 'Seleccionar domiciliario'}
                                </span>
                                <ChevronDown size={16} aria-hidden="true" />
                            </button>
                            {abierta && lista.length > 0 && (
                                <ul className="des-opciones" role="listbox" aria-label="Domiciliarios">
                                    {lista.map((d) => (
                                        <li key={d.id} role="none">
                                            <button
                                                type="button"
                                                role="option"
                                                aria-selected={seleccion === d.id}
                                                aria-disabled={!d.disponible}
                                                className={`des-opcion${d.disponible ? '' : ' no-disponible'}${seleccion === d.id ? ' elegida' : ''}`}
                                                onClick={() => elegir(d)}
                                            >
                                                <span>{d.nombre}</span>
                                                <span className={d.disponible ? 'des-disponible' : 'des-no-disponible'}>
                                                    {d.disponible ? 'Disponible' : 'No disponible'}
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {faltaSeleccion && <p className="des-campo-error" role="alert">{MSJ_SELECCIONE}</p>}
                        </>
                    )}
                </div>

                {sinDisponibles && !yaAsignado && <AvisoModal>{MSJ_SIN_DISPONIBLES}</AvisoModal>}
                {elegido && !yaAsignado && !error && !abierta && (
                    <AvisoModal tipo="info">{elegido.nombre} está disponible para recibir el pedido.</AvisoModal>
                )}
                {yaAsignado && (
                    <p className="des-modal-nota">Se conserva la asignación a {nombreAsignado}. No se permite asignar un segundo domiciliario.</p>
                )}
                {errorServidor && !yaAsignado && (
                    <p className="des-modal-nota">La asignación no se modificó. Puedes volver a intentarlo.</p>
                )}

                <div className="des-modal-botones">
                    <button type="button" className="des-boton des-boton-borde" onClick={onCerrar} disabled={enviando}>Cancelar</button>
                    {yaAsignado ? (
                        <button type="button" className="des-boton des-boton-primario" onClick={() => onVerAsignado(yaAsignado)}>
                            Ver pedido asignado
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="des-boton des-boton-primario"
                            onClick={asignar}
                            disabled={enviando || sinDisponibles || domiciliarios === null}
                        >
                            {enviando ? 'Asignando…' : 'Asignar domiciliario'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

export default ModalAsignarDomiciliario;
