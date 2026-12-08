// src/utils/productos.js — reglas del catálogo de productos (Épica 1) sin dependencias de React.
// Se extrajeron de EditarProducto.jsx y ConsultarProductos.jsx para poder probarlas de forma unitaria.

// E1-HU2 ESC3: ¿el formulario trae los mismos datos que el producto guardado?
// Ignora espacios en los extremos del nombre y compara precio y stock como texto ("3000" === 3000).
export const sonProductosIguales = (a, b) =>
    a.nombre.trim() === b.nombre.trim() &&
    String(a.precio) === String(b.precio) &&
    a.categoria === b.categoria &&
    String(a.stock) === String(b.stock) &&
    (a.unidad || 'lb') === (b.unidad || 'lb');

// E1-HU3: búsqueda por nombre, sin distinguir mayúsculas y sin espacios en los extremos.
// Un término vacío devuelve el catálogo completo.
export const filtrarProductos = (productos, busqueda) => {
    const termino = String(busqueda ?? '').trim().toLowerCase();
    return termino ? productos.filter((producto) => producto.nombre.toLowerCase().includes(termino)) : productos;
};
