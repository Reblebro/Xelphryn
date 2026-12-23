# Xelphryn

*Pronounced ZEL-frin · Noun*

**The unseen current that reshapes a system from within, liberating its potential without breaking its form.**

An Omnivareth project for local desktop interface customization. Initial target: Discord desktop on Linux and Windows.

## Status

| Component | Verification |
|---|---|
| Plugin lifecycle and CSS helper | Unit tested |
| Installation detection | Mock Linux/Windows tests passed; Snap and real installations unverified |
| SHA-256 backup and redirect removal | Mock archive tests passed |
| Entrypoint redirect | Filesystem tested only; Electron startup precedence unverified |
| Preload and Webpack integration | Pending |

Node v22.16.0: 8 tests passed, zero failures. The original archive remains untouched. Unpatch removes the generated redirect and retains the backup. Updated archives require manual reconciliation. No live Discord compatibility claim.
