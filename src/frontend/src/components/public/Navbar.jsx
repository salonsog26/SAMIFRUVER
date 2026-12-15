// src/components/public/Navbar.jsx
import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ShoppingCart, Search } from 'lucide-react';
import { obtenerSesion } from '../../utils/auth';
import { useCarrito } from '../../utils/carrito';
import logo from '../../assets/logo-samifruver.png';
import '../../styles/variables.css';

export const iniciales = (texto = '') =>
    String(texto).split('@')[0].split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'US';

// cartCount es opcional: por defecto se muestra la cantidad de unidades del carrito del cliente.
function Navbar({ cartCount }) {
    const sesion = obtenerSesion();
    const carrito = useCarrito();
    const cantidad = cartCount ?? carrito.unidades;
    const esCliente = sesion?.rol === 'cliente';

    return (
        <header className="public-navbar">
            <Link to="/" className="public-navbar-brand">
                <img src={logo} alt="Samifruver" className="public-navbar-logo-img" />
            </Link>

            {esCliente && (
                <nav className="public-navbar-links" aria-label="Secciones de la tienda">
                    <NavLink to="/" end className={({ isActive }) => `public-navbar-link${isActive ? ' activo' : ''}`}>Catálogo</NavLink>
                    <NavLink to="/pedidos" className={({ isActive }) => `public-navbar-link${isActive ? ' activo' : ''}`}>Mis pedidos</NavLink>
                    <NavLink to="/metodos-pago" className={({ isActive }) => `public-navbar-link${isActive ? ' activo' : ''}`}>Métodos de pago</NavLink>
                </nav>
            )}

            <label className="public-navbar-search">
                <Search className="public-navbar-search-icon" size={18} aria-hidden="true" />
                <input
                    type="text"
                    className="public-navbar-search-input"
                    placeholder="Buscar frutas, verduras..."
                    aria-label="Buscar productos"
                />
            </label>

            <div className="public-navbar-actions">
                <Link to="/carrito" className="public-navbar-cart" aria-label={`Carrito, ${cantidad} ${cantidad === 1 ? 'unidad' : 'unidades'}`}>
                    <ShoppingCart className="public-navbar-cart-icon" size={22} aria-hidden="true" />
                    <span className="public-navbar-cart-badge">{cantidad}</span>
                </Link>
                {!sesion && (
                    <>
                        <Link to="/login" className="btn-outline">Iniciar Sesión</Link>
                        <Link to="/registro" className="btn-primary-nav">Registrarse</Link>
                    </>
                )}
                {sesion && (
                    <Link
                        to={sesion.rol === 'admin' ? '/admin/productos' : sesion.rol === 'domiciliario' ? '/domiciliario/pedidos' : '/perfil'}
                        className="public-navbar-user"
                        aria-label={sesion.rol === 'admin' ? 'Ir al panel de administrador' : sesion.rol === 'domiciliario' ? 'Ir al portal del domiciliario' : 'Ir a mi perfil'}
                    >
                        <span className="public-navbar-user-name">{(sesion.nombre || 'Usuario').split(' ')[0]}</span>
                        <span className="public-navbar-avatar">{iniciales(sesion.nombre || sesion.correo)}</span>
                    </Link>
                )}
            </div>
        </header>
    );
}

export default Navbar;