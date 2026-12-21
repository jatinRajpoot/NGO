# Remediation completion — 16 November 2026

[PR #37](https://github.com/jatinRajpoot/NGO/pull/37) is merged as `8b47ab2a97a2ef0a908cfdddaa716888735acde2`. Its fixes address the 12 findings in the [original review](pr-review-2026-11-16.md). The Cloud Run deployment succeeded, and read-only verification confirmed that its revision is healthy and serves 100% of traffic. GitHub currently has no open pull requests.

## Finding disposition

| Findings | Delivered behavior |
| --- | --- |
| STD-1, STD-2 | Shared conditional GCS writes retry conflicts; public references no longer depend on collection length. |
| SPEC-1 | Registration, approval, blocking, login and recovery use canonical accounts. Recovery requires delivered, expiring, single-use codes. |
| SPEC-2, SPEC-3 | Enquiries and donations use canonical collections with legacy imports; administrators can reconcile submitted payments. |
| SPEC-4 | Overview totals aggregate durable records rather than invented activity. |
| SPEC-5 | Certificate verification enforces approval and rejection status. |
| ADD-1 | Simulations cannot issue real donations, receipts, campaign credits or active mandates. |
| ADD-2 | Admin paths use durable modules or explicitly unavailable controls; unsupported operations and deliveries no longer report success. |
| ADD-3 | Member profile photo changes persist. |
| ADD-4 | The site uses native Next.js certificate APIs without the absent Flask proxy. |
| ADD-5 | The optional Flask backend requires authenticated administrator access to private records and disables payment bypasses. |

## Release verification

| Check | Observed result |
| --- | --- |
| PR checks | All four passed before merge; no unresolved review threads were reported at merge. |
| Post-merge quality checks | [Succeeded](https://github.com/jatinRajpoot/NGO/actions/runs/43848238548). |
| Production deployment | [Succeeded](https://github.com/jatinRajpoot/NGO/actions/runs/43848238551) at 10:24 UTC on 16 November 2026. |
| Cloud Run configuration | Project `aitryout-485605`, region `asia-south1`, service `gsdd-foundation`; revision `gsdd-foundation-00028-bn9` is Ready and ContainerHealthy with 100% traffic. Deployment logs associate this revision with the merged commit's image tag. |
| Public HTTP checks | `/`, `/member/login/`, `/membership/`, `/internships/verify-certificate/` and `/admin/` returned 200 with `X-Content-Type-Options: nosniff`. |
| Access boundaries | Unauthenticated `/api/member/me/` and `/api/admin/support/enquiries/` returned 401. |
| Native certificate API | `/api/certificates/` returned the expected 400 JSON response requiring a certificate code. |

The PR records successful local production build, syntax checks, integration and workflow regressions, responsive browser checks, mocked backend security tests and a production dependency audit with zero reported vulnerabilities. This continuation verified the completed release and public HTTP boundaries; it did not repeat those local suites or create production test records.

## Operational limits

Email recovery requires a configured delivery provider; without one, members receive office-assistance instructions. Sandbox checkout does not collect money. AutoPay remains pending until verified authorization exists. Team administration, appointment issuance and other unsupported legacy controls remain explicitly unavailable; certificate email and external message delivery are not claimed as completed.

The original review and its evidence bundle remain preserved. The local application checkout remains at its earlier commit; this verification did not change branches or replace working files.
