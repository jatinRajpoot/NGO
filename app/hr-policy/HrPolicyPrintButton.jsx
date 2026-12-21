'use client';

import { Printer } from 'lucide-react';

export default function HrPolicyPrintButton() {
  return (
    <button
      type="button"
      className="button button-blue"
      onClick={() => window.print()}
    >
      <Printer size={16} aria-hidden="true" /> Print / Save as PDF
    </button>
  );
}
