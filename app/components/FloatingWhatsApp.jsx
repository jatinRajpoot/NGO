'use client';

import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { Phone, MessageCircle, X, ArrowRight, Clock } from 'lucide-react';
import { organization } from '../data/site-data';

// Round 3A: the floating bubble only renders on a tiny allowlist of
// marketing pages. Everywhere else (forms, directories, portals, donate,
// contact, jobs, cards…) it stays unmounted, so it can never overlap an
// input, filter, or card on mobile or desktop. Header/drawer/footer already
// carry direct Phone/WhatsApp/Contact actions on those pages.
const FLOATING_WA_ALLOWED_PATHS = new Set(['/', '/about', '/impact', '/our-solution']);

function normalizeFloatPath(pathname) {
  if (!pathname) return '/';
  const clean = String(pathname).split('#')[0].split('?')[0];
  return clean.replace(/\/+$/, '') || '/';
}

export default function FloatingWhatsApp() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef(null);
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    closeBtnRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!FLOATING_WA_ALLOWED_PATHS.has(normalizeFloatPath(pathname))) {
    return null;
  }

  const cleanPhone = organization.phoneHref.replace(/\+/g, '');

  function getWhatsAppHref(message) {
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  }

  return (
    <div className="floating-whatsapp-container floating-wa-root no-print" data-no-translate>
      {isOpen && (
        <div className="floating-whatsapp-popup" role="dialog" aria-label="WhatsApp & Helpline Direct Connect">
          <div className="fwa-header">
            <div className="fwa-avatar-row">
              <div className="fwa-avatar" aria-hidden="true">GSDD</div>
              <div>
                <p style={{ margin: 0, fontWeight: 700, fontSize: '15px', lineHeight: 1.25 }}>GSDD Foundation</p>
                <span className="fwa-status">
                  <span className="online-dot" aria-hidden="true" /> Official NGO Support
                </span>
              </div>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              className="fwa-close-btn"
              onClick={() => {
                setIsOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label="Close WhatsApp chat popup"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="fwa-body">
            <div className="fwa-msg-bubble">
              <p>Namaste! 🙏 Welcome to Global Skills &amp; Digital Development Foundation.</p>
              <p>How can our executive team assist you today?</p>
              <span className="fwa-timestamp"><Clock size={11} aria-hidden="true" /> Typically replies within 15 mins</span>
            </div>

            <div className="fwa-quick-options">
              <span className="fwa-quick-title">Quick Topics:</span>
              <a
                href={getWhatsAppHref('Hello GSDD Foundation, I would like information regarding Membership and Registration.')}
                target="_blank"
                rel="noopener noreferrer"
                className="fwa-option-chip"
              >
                <span>Membership &amp; Registration</span>
                <ArrowRight size={13} aria-hidden="true" />
              </a>

              <a
                href={getWhatsAppHref('Hello GSDD Foundation, I want to make an online donation and receive my 80G tax receipt.')}
                target="_blank"
                rel="noopener noreferrer"
                className="fwa-option-chip"
              >
                <span>Donation &amp; 80G Tax Exemption</span>
                <ArrowRight size={13} aria-hidden="true" />
              </a>

              <a
                href={getWhatsAppHref('Hello GSDD Foundation, I want to verify a document or request a visitor certificate.')}
                target="_blank"
                rel="noopener noreferrer"
                className="fwa-option-chip"
              >
                <span>Certificate Request / Verification</span>
                <ArrowRight size={13} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="fwa-footer">
            <a
              href={`tel:${organization.phoneHref}`}
              className="fwa-call-btn"
              aria-label="Direct call GSDD helpline"
            >
              <Phone size={15} aria-hidden="true" /> Direct Call: {organization.phone}
            </a>
            <a
              href={getWhatsAppHref('Hello GSDD Foundation, I am reaching out from your website.')}
              target="_blank"
              rel="noopener noreferrer"
              className="fwa-wa-btn"
              aria-label="Start WhatsApp Chat"
            >
              <MessageCircle size={16} aria-hidden="true" /> Start WhatsApp Chat
            </a>
          </div>
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        className="floating-fab"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close WhatsApp chat and assistance' : 'Open WhatsApp chat, call and assistance'}
        title="WhatsApp chat & call"
      >
        {isOpen ? <X size={18} aria-hidden="true" /> : <MessageCircle size={18} aria-hidden="true" />}
      </button>
    </div>
  );
}
