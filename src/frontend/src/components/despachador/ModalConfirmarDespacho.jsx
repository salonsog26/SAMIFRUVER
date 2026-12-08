// src/components/despachador/ModalConfirmarDespacho.jsx — E6-HU3 Despachar el pedido (confirmación)
// CA4: "Cancelar" cierra el modal sin llamar al servidor. CA5: si falla, el pedido no se modifica.
import React, { useEffect, useState } from 'react';
import { X, Info, CircleAlert } from 'lucide-react';
import useFocoModal from '../../utils/useFocoModal';
import { despacharPedidoDespacho, MSJ_ERROR_DESPACHAR } from '../../utils/despacho';
import { ResumenPedido } from './PiezasDespacho';

function ModalConfirmarDespacho({ pedido, onCerrar, onDespachado }) {
    const dialogoRef = useFocoModal();
    const [error, setError] = useState('');
    const [enviando, setEnviando] = useState(false);
    const nombre = pedido.domiciliario?.nombre || 'el domiciliario';

    useEffect(() => {
        const alTeclear = (e) => { if (e.key === 'Escape' && !enviando) onCerrar(); };
        document.addEventListener('keydown', alTeclear);
        return () => document.removeEventListener('keydown', alTeclear);
    }, [enviando, onCerrar]);

    const confirmar = async () => {
        if (enviando) return;
        setEnviando(true);
        setError('');
        const r = await despacharPedidoDespacho(pedido.id);
        setEnviando(false);
        if (r.ok && r.data.pedido) { onDespachado(r.data); return; }
        setError(r.red || r.status >= 500 || !r.data.mensaje ? MSJ_ERROR_DESPACHAR : r.data.mensaje);
    };

    return (
        <div className="modal-overlay des-overlay" onClick={enviando ? undefined : onCerrar}>
            <div
                ref={dialogoRef}
                className="des-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="des-modal-despacho"
                tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="des-modal-cabecera">
                    <h2 id="des-modal-despacho" className="des-modal-titulo">Confirmar despacho</h2>
                    <button type="button" className="des-modal-cerrar" aria-label="Cerrar" onClick={onCerrar} disabled={enviando}><X size={14} /></button>
                </div>
                <p className="des-modal-subtitulo">¿Confirma que el pedido fue entregado al domiciliario para iniciar el proceso de entrega?</p>

                <ResumenPedido pedido={pedido} conDomiciliario />

                <div className="des-aviso des-aviso-info" role="status">
                    <Info size={15} aria-hidden="true" />
                    <span>Preparación: Preparado · El pedido se entregará a {nombre}.</span>
                </div>
                {error && (
                    <div className="des-aviso des-aviso-error" role="alert">
                        <CircleAlert size={15} aria-hidden="true" />
                        <span>{error}</span>
                    </div>
                )}
                {!error && (
                    <p className="des-modal-nota">
                        El seguimiento seguirá en &quot;En preparación&quot; hasta que el domiciliario seleccione &quot;Iniciar entrega&quot;.
                    </p>
                )}

                <div className="des-modal-botones">
                    <button type="button" className="des-boton des-boton-borde" onClick={onCerrar} disabled={enviando}>Cancelar</button>
                    <button type="button" className="des-boton des-boton-primario" onClick={confirmar} disabled={enviando}>
                        {enviando ? 'Confirmando…' : 'Confirmar despacho'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ModalConfirmarDespacho;
