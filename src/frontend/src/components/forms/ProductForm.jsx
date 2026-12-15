import React, { useRef, useState } from 'react';
import '../../styles/variables.css';

const LADO_MAX = 600; // px del lado mayor de la foto guardada

function ProductForm({ modoEdicion = false, datosIniciales = {}, errores = {}, onSubmit, onCancel }) {
    const formRef = useRef(null);
    const [previewImagen, setPreviewImagen] = useState(datosIniciales.imagen || null);
    const [imagenBase64, setImagenBase64] = useState(datosIniciales.imagen || '');
    const [errorImagen, setErrorImagen] = useState('');
    const imagenRef = useRef(datosIniciales.imagen || '');

    const obtenerDatosFormulario = () => {
        const formEl = formRef.current;
        if (!formEl) return {};
        return {
            nombre: formEl.elements.namedItem('nombre').value,
            precio: formEl.elements.namedItem('precio').value,
            categoria: formEl.elements.namedItem('categoria').value,
            stock: formEl.elements.namedItem('stock').value,
            unidad: formEl.elements.namedItem('unidad').value,
            imagen: imagenRef.current,
        };
    };

    const manejarCambioImagen = (e) => {
        const archivo = e.target.files[0];
        if (!archivo) return;

        const tiposPermitidos = ['image/jpeg', 'image/png', 'image/webp'];
        if (!tiposPermitidos.includes(archivo.type)) {
            setErrorImagen('Solo se permiten imágenes JPG, PNG o WEBP');
            e.target.value = '';
            return;
        }

        const maxBytes = 2 * 1024 * 1024; // 2MB
        if (archivo.size > maxBytes) {
            setErrorImagen('La imagen no debe superar 2MB');
            e.target.value = '';
            return;
        }

        const urlTemporal = URL.createObjectURL(archivo);
        const img = new Image();
        img.onload = () => {
            if (img.naturalWidth < 300 || img.naturalHeight < 300) {
                setErrorImagen('La imagen debe tener al menos 300x300 píxeles');
                e.target.value = '';
                URL.revokeObjectURL(urlTemporal);
                return;
            }

            setErrorImagen('');
            setPreviewImagen(urlTemporal);

            // La foto viaja en cada listado y en cada pedido: se reduce a 600 px en WebP (de ~2 MB a decenas de KB).
            const escala = Math.min(1, LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
            const lienzo = document.createElement('canvas');
            lienzo.width = Math.round(img.naturalWidth * escala);
            lienzo.height = Math.round(img.naturalHeight * escala);
            const ctx = lienzo.getContext && lienzo.getContext('2d');
            if (ctx) {
                ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
                let reducida = lienzo.toDataURL('image/webp', 0.8);
                // Safari no exporta WebP (devuelve PNG, más pesado): ahí se usa JPEG.
                if (!reducida.startsWith('data:image/webp')) reducida = lienzo.toDataURL('image/jpeg', 0.85);
                imagenRef.current = reducida;
                setImagenBase64(reducida);
                return;
            }

            // Sin canvas disponible: se envía el archivo tal cual, en base64
            const lector = new FileReader();
            lector.onload = () => {
                imagenRef.current = lector.result;
                setImagenBase64(lector.result);
            };
            lector.readAsDataURL(archivo);
        };
        img.onerror = () => {
            setErrorImagen('No se pudo leer el archivo como imagen');
            e.target.value = '';
        };
        img.src = urlTemporal;
    };

    const manejarSubmit = (e) => {
        e.preventDefault();
        const datos = obtenerDatosFormulario();
        // Siempre se envía: el padre valida y marca en rojo los campos faltantes ("Este campo es obligatorio").
        if (onSubmit) onSubmit(datos);
    };

    const manejarCancelar = () => {
        if (onCancel) onCancel(obtenerDatosFormulario());
    };

    return (
        <form ref={formRef} className="form-card" onSubmit={manejarSubmit} noValidate>

            <div className="form-group">
                <label className="form-label" htmlFor="campo-nombre">Nombre del Producto</label>
                <div className={`form-input-wrapper ${errores.nombre ? 'has-error' : ''}`}>
                    <input
                        type="text"
                        name="nombre"
                        id="campo-nombre"
                        className="form-input"
                        defaultValue={datosIniciales.nombre || ''}
                        placeholder="Ej. Pimentón, Tomate..."
                    />
                </div>
                {!errores.nombre && <span className="form-hint">2 a 60 caracteres: letras, números y espacios. Ej.: Tomate chonto</span>}
                {errores.nombre && <span className="form-error-text">{errores.nombre}</span>}
            </div>

            <div className="form-group">
                <label className="form-label" htmlFor="campo-unidad">Unidad de medida</label>
                <div className={`form-input-wrapper ${errores.unidad ? 'has-error' : ''}`}>
                    <select
                        name="unidad"
                        id="campo-unidad"
                        className="form-input"
                        defaultValue={datosIniciales.unidad || 'unidad'}
                    >
                        <option value="unidad">Por unidad</option>
                        <option value="lb">Por libra</option>
                    </select>
                </div>
                {errores.unidad && <span className="form-error-text">{errores.unidad}</span>}
            </div>

            <div className="form-group">
                <label className="form-label" htmlFor="campo-precio">Precio (COP)</label>
                <div className={`form-input-wrapper ${errores.precio ? 'has-error' : ''}`}>
                    <input
                        type="number"
                        name="precio"
                        id="campo-precio"
                        className="form-input"
                        defaultValue={datosIniciales.precio || ''}
                        min="0"
                        step="any"
                    />
                </div>
                {!errores.precio && <span className="form-hint">Solo números, sin puntos, comas ni ceros a la izquierda. Ej.: 2800 (máximo $10.000.000)</span>}
                {errores.precio && <span className="form-error-text">{errores.precio}</span>}
            </div>

            <div className="form-group">
                <label className="form-label" htmlFor="campo-categoria">Categoría</label>
                <div className={`form-input-wrapper ${errores.categoria ? 'has-error' : ''}`}>
                    <select name="categoria"
                        id="campo-categoria" className="form-input" defaultValue={datosIniciales.categoria || ''}>
                        <option value="">Seleccionar...</option>
                        <option value="Verduras">Verduras</option>
                        <option value="Frutas">Frutas</option>
                        <option value="Especias">Especias</option>
                    </select>
                </div>
                {errores.categoria && <span className="form-error-text">{errores.categoria}</span>}
            </div>

            <div className="form-group">
                <label className="form-label" htmlFor="campo-stock">Stock disponible</label>
                <div className={`form-input-wrapper ${errores.stock ? 'has-error' : ''}`}>
                    <input
                        type="number"
                        name="stock"
                        id="campo-stock"
                        className="form-input"
                        defaultValue={datosIniciales.stock || ''}
                        min="1"
                        step="1"
                    />
                </div>
                {!errores.stock && <span className="form-hint">Número entero mayor que 0, sin decimales. Ej.: 25 (máximo 1.000.000)</span>}
                {errores.stock && <span className="form-error-text">{errores.stock}</span>}
            </div>

            <div className="form-group">
                <label className="form-label" htmlFor="campo-imagen">Foto del producto</label>
                <div className={`form-input-wrapper ${errorImagen || errores.imagen ? 'has-error' : ''}`}>
                    <input
                        type="file"
                        id="campo-imagen"
                        name="imagenArchivo"
                        className="form-input"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={manejarCambioImagen}
                    />
                </div>
                {previewImagen && (
                    <img src={previewImagen} alt="Vista previa del producto" className="form-preview-imagen" />
                )}
                {!errorImagen && !errores.imagen && <span className="form-hint">Formato JPG, PNG o WEBP, de 300 × 300 píxeles o más y hasta 2 MB</span>}
                {(errorImagen || errores.imagen) && <span className="form-error-text">{errorImagen || errores.imagen}</span>}
            </div>

            <div className="button-group">
                <button type="submit" className="btn-primary">
                    {modoEdicion ? 'Guardar Cambios' : 'Guardar Producto'}
                </button>
                <button type="button" className="btn-secondary" onClick={manejarCancelar}>
                    Cancelar
                </button>
            </div>

        </form>
    );
}

export default ProductForm;