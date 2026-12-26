'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { organization } from '../data/site-data';

const PRESET_AMOUNTS = [500, 1500, 5000];

export default function EditorialGiveBand() {
  const [selected, setSelected] = useState(1500);

  return (
    <section className="em-obsidian-band" aria-label="Support transparent giving">
      <div className="gp-container em-obsidian-inner">
        <div className="em-obsidian-copy">
          <p className="em-obsidian-kicker em-mono">OPEN STATUTORY LEDGER · 80G TAX-EXEMPT</p>
          <h2>Every rupee <em>accounted for.</em></h2>
          <p className="em-obsidian-ledger em-mono">
            CIN {organization.cin} &middot; DARPAN {organization.darpan} &middot; 80G {organization.tax80g}
          </p>
        </div>

        <div className="em-obsidian-actions">
          <div className="em-give-pills" role="group" aria-label="Suggested donation amounts">
            {PRESET_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                className={`em-amt-pill${selected === amt ? ' is-active' : ''}`}
                aria-pressed={selected === amt}
                onClick={() => setSelected(amt)}
              >
                ₹{amt.toLocaleString('en-IN')}
              </button>
            ))}
          </div>
          <Link className="em-obsidian-cta" href={`/donate/?amount=${selected}`} prefetch={false}>
            <span>Donate</span>{' '}
            <span>₹{selected.toLocaleString('en-IN')}</span>{' '}
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
