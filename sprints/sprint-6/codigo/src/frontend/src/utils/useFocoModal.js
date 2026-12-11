// src/utils/useFocoModal.js — accesibilidad de los diálogos (compartido por las Épicas 5 y 6)
// Foco inicial dentro del diálogo y Tab/Shift+Tab dentro de él; al cerrar devuelve el foco.
import { useEffect, useRef } from 'react';

const SELECTOR_FOCO = 'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export default function useFocoModal() {
    const ref = useRef(null);
    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        const anterior = document.activeElement;
        const primerFoco = el.querySelector(SELECTOR_FOCO);
        (primerFoco || el).focus();
        const alTeclear = (e) => {
            if (e.key !== 'Tab') return;
            const focos = [...el.querySelectorAll(SELECTOR_FOCO)];
            if (!focos.length) return;
            const primero = focos[0];
            const ultimo = focos[focos.length - 1];
            if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
            else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
        };
        el.addEventListener('keydown', alTeclear);
        return () => {
            el.removeEventListener('keydown', alTeclear);
            if (anterior instanceof HTMLElement) anterior.focus();
        };
    }, []);
    return ref;
}
