// src/components/public/Footer.jsx
import React from 'react';
import logo from '../../assets/logo-samifruver.png';
import '../../styles/variables.css';

function Footer() {
    return (
        <footer className="public-footer">
            <img src={logo} alt="Samifruver" className="public-footer-logo-img" />
            <div className="public-footer-info">
                <span>© 2026 Samifruver · Agricultura que nos une</span>
                <span>Contacto · Términos · Privacidad</span>
            </div>
        </footer>
    );
}

export default Footer;