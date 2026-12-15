// src/components/public/ProductCard.jsx
import React from 'react';
import { Plus } from 'lucide-react';
import Badge from '../ui/Badge';
import { resolverImagen, alFallarImagen } from '../../utils/imagenes';
import '../../styles/variables.css';

// onAgregar es opcional: sin él la tarjeta es solo informativa. agotado deshabilita el botón.
function ProductCard({ nombre, categoria, precio, unidad = 'lb', imagen, agotado = false, onAgregar }) {
    return (
        <article className="product-card">
            <div className="product-card-image-wrapper">
                <img src={resolverImagen(imagen)} alt={nombre} className="product-card-image" onError={alFallarImagen} />
                {agotado && <span className="product-card-agotado" aria-hidden="true">Agotado</span>}
                <button
                    type="button"
                    className="product-card-add"
                    disabled={agotado}
                    onClick={onAgregar}
                    aria-label={agotado ? `${nombre} agotado` : `Agregar ${nombre} al carrito`}
                >
                    <Plus size={20} aria-hidden="true" />
                </button>
            </div>
            <div className="product-card-fila">
                <h3 className="product-card-name">{nombre}</h3>
                <span className="product-card-price">
                    {precio} <span className="product-card-unit">/ {unidad}</span>
                </span>
            </div>
            <Badge categoria={categoria} />
        </article>
    );
}

export default ProductCard;
