// src/pages/despachador/PerfilDespachador.jsx — "Mi perfil" del despachador (menú lateral de la Épica 6)
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Phone, LogOut } from 'lucide-react';
import Avatar from '../../components/domiciliario/Avatar';
import { obtenerSesion, cerrarSesion } from '../../utils/auth';
import { obtenerPerfilDespachador } from '../../utils/despacho';
import '../../styles/variables.css';
import '../../styles/pedidos.css';
import '../../styles/domicilios.css';
import '../../styles/despacho.css';

function PerfilDespachador() {
    const navigate = useNavigate();
    const [perfil, setPerfil] = useState(() => obtenerSesion());

    useEffect(() => {
        obtenerPerfilDespachador().then((r) => { if (r.ok && r.data.despachador) setPerfil(r.data.despachador); });
    }, []);

    const salir = () => {
        cerrarSesion();
        navigate('/login');
    };

    const nombre = perfil?.nombre || 'Despachador';
    return (
        <div className="dom-pagina des-pagina">
            <nav className="dom-migas" aria-label="Ruta de navegación">
                <Link to="/despachador">Inicio</Link> / Mi perfil
            </nav>
            <h1 className="dom-titulo">Mi perfil</h1>
            <p className="dom-subtitulo">Datos de tu cuenta de despachador.</p>

            <section className="dom-perfil-hero">
                <Avatar nombre={nombre} foto={perfil?.foto} className="dom-avatar dom-perfil-avatar" />
                <div className="dom-perfil-hero-texto">
                    <h2>{nombre}</h2>
                    <span className="dom-perfil-rol">Despachador</span>
                </div>
            </section>

            <div className="dom-perfil-grid">
                <section className="ped-tarjeta" aria-label="Datos de contacto">
                    <h2 className="ped-tarjeta-titulo">Datos de contacto</h2>
                    <div className="dom-dato dom-perfil-dato">
                        <Mail size={18} aria-hidden="true" />
                        <div><span>Correo</span><strong>{perfil?.correo || '—'}</strong></div>
                    </div>
                    <div className="dom-dato dom-perfil-dato">
                        <Phone size={18} aria-hidden="true" />
                        <div><span>Teléfono</span><strong>{perfil?.telefono || '—'}</strong></div>
                    </div>
                </section>
                <section className="ped-tarjeta" aria-label="Accesos rápidos">
                    <h2 className="ped-tarjeta-titulo">Accesos rápidos</h2>
                    <div className="des-accesos">
                        <Link to="/despachador/pedidos/pendientes" className="des-boton des-boton-borde">Pedidos pendientes</Link>
                        <Link to="/despachador/pedidos/despacho" className="des-boton des-boton-borde">Despacho de pedidos</Link>
                    </div>
                </section>
            </div>

            <div className="dom-perfil-sesion">
                <span className="dom-acciones-texto">¿Terminaste tu turno?</span>
                <button type="button" className="des-boton des-boton-borde" onClick={salir}>
                    <LogOut size={16} aria-hidden="true" /> Cerrar sesión
                </button>
            </div>
        </div>
    );
}

export default PerfilDespachador;
