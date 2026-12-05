// src/components/despachador/DespachadorLayout.jsx — E6: portal del despachador (header + sidebar + contenido)
// Reutiliza la estructura y los estilos del portal del domiciliario (clases dom-*), con el menú del despachador:
// MI ESPACIO → Inicio, Pedidos, Mi perfil · Centro de ayuda · usuario · Cerrar sesión.
import React, { useCallback, useMemo, useState } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Home, Package, User, CircleHelp, LogOut, Menu, Search, Bell, ChevronDown, X } from 'lucide-react';
import logo from '../../assets/logo-samifruver.png';
import { obtenerSesion, cerrarSesion } from '../../utils/auth';
import Avatar from '../domiciliario/Avatar';
import useMenuLateral from '../../utils/useMenuLateral';
import '../../styles/variables.css';
import '../../styles/domicilios.css';
import '../../styles/despacho.css';

const MENU = [
    { to: '/despachador', texto: 'Inicio', Icono: Home, end: true },
    { to: '/despachador/pedidos', texto: 'Pedidos', Icono: Package },
    { to: '/despachador/perfil', texto: 'Mi perfil', Icono: User }
];

function DespachadorLayout() {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const sesion = obtenerSesion();
    const nombre = sesion?.nombre || 'Despachador';
    const { abierto, abrir, cerrar } = useMenuLateral();
    const [busqueda, setBusqueda] = useState('');
    const [colapsado, setColapsado] = useState(false);
    const [avisos, setAvisos] = useState([]);

    // Las páginas reportan pedidos nuevos o cancelados; la campana muestra un punto mientras haya avisos sin leer.
    const agregarAviso = useCallback((aviso) => {
        setAvisos((prev) => [{ ...aviso, id: `${Date.now()}-${Math.random()}`, leido: false }, ...prev].slice(0, 20));
    }, []);
    const haySinLeer = avisos.some((a) => !a.leido);
    const contexto = useMemo(() => ({ agregarAviso }), [agregarAviso]);

    const alternarMenu = () => {
        if (window.innerWidth < 900) abrir();
        else setColapsado((c) => !c);
    };

    // La búsqueda del header filtra la pestaña actual (o Pendientes si se busca desde otra página).
    const buscar = (e) => {
        e.preventDefault();
        const q = busqueda.trim();
        const base = /^\/despachador\/pedidos\/(pendientes|asignados|despacho)$/.test(pathname) ? pathname : '/despachador/pedidos/pendientes';
        navigate(q ? `${base}?busqueda=${encodeURIComponent(q)}` : base);
    };

    const salir = () => {
        cerrarSesion();
        navigate('/login');
    };

    return (
        <div className="dom-layout des-layout">
            <header className="dom-header">
                <button type="button" className="dom-hamburguesa" aria-label="Abrir menú" aria-expanded={abierto || colapsado} onClick={alternarMenu}>
                    <Menu size={22} />
                </button>
                <NavLink to="/despachador/pedidos" className="dom-header-logo">
                    <img src={logo} alt="Samifruver" />
                </NavLink>
                <form className="dom-buscador" role="search" onSubmit={buscar}>
                    <Search size={16} aria-hidden="true" />
                    <input
                        type="search"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar por número de pedido o dirección"
                        aria-label="Buscar por número de pedido o dirección"
                    />
                </form>
                <div className="dom-header-acciones">
                    <button
                        type="button"
                        className="dom-campana"
                        aria-label={haySinLeer ? 'Avisos nuevos' : 'Sin avisos nuevos'}
                        onClick={() => setAvisos((prev) => prev.map((a) => ({ ...a, leido: true })))}
                    >
                        <Bell size={20} />
                        {haySinLeer && <span className="dom-campana-punto" aria-hidden="true" />}
                    </button>
                    <span className="des-separador" aria-hidden="true" />
                    <NavLink to="/despachador/perfil" className="dom-usuario" aria-label="Ir a mi perfil">
                        <Avatar nombre={nombre} foto={sesion?.foto} />
                        <span className="dom-usuario-texto">
                            <strong>{nombre}</strong>
                            <span>Despachador</span>
                        </span>
                        <ChevronDown size={16} aria-hidden="true" />
                    </NavLink>
                </div>
            </header>

            {abierto && <div className="sidebar-backdrop" onClick={cerrar} />}

            <div className="dom-cuerpo">
                <aside className={`dom-sidebar${abierto ? ' abierto' : ''}${colapsado ? ' colapsado' : ''}`} aria-label="Menú del despachador">
                    <div className="dom-sidebar-logo">
                        <img src={logo} alt="" aria-hidden="true" />
                        <button type="button" className="sidebar-cerrar" aria-label="Cerrar menú" onClick={cerrar}>
                            <X size={20} />
                        </button>
                    </div>

                    <nav className="dom-sidebar-menu">
                        <p className="dom-menu-etiqueta">Mi espacio</p>
                        {MENU.map(({ to, texto, Icono, end }) => (
                            <NavLink
                                key={to}
                                to={to}
                                end={end}
                                className={({ isActive }) => `dom-item${isActive ? ' activo' : ''}`}
                            >
                                <Icono size={18} aria-hidden="true" />
                                <span>{texto}</span>
                            </NavLink>
                        ))}
                    </nav>

                    <div className="dom-sidebar-abajo">
                        <button type="button" className="dom-item dom-item-suelto" title="Próximamente" aria-disabled="true" onClick={(e) => e.preventDefault()}>
                            <CircleHelp size={18} aria-hidden="true" />
                            <span>Centro de ayuda</span>
                        </button>
                        <div className="dom-sidebar-usuario">
                            <Avatar nombre={nombre} foto={sesion?.foto} className="sidebar-avatar" />
                            <div className="dom-sidebar-usuario-texto">
                                <span className="sidebar-user-name">{nombre}</span>
                                <span className="sidebar-user-role">Despachador</span>
                            </div>
                        </div>
                        <button type="button" className="sidebar-logout" onClick={salir}>
                            <LogOut size={16} />
                            Cerrar sesión
                        </button>
                    </div>
                </aside>

                <main className="dom-main">
                    <Outlet context={contexto} />
                </main>
            </div>
        </div>
    );
}

export default DespachadorLayout;
