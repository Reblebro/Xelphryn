# Xelphryn

*Pronounced ZEL-frin · Noun*

**The unseen current that reshapes a system from within, liberating its potential without breaking its form.**

An Omnivareth project for local desktop interface customization. Initial target: Discord desktop on Linux and Windows.

## Architecture

- CLI: installation discovery, explicit patch consent, integrity checks, backup and rollback.
- Runtime: local theme loading and plugin lifecycle management.
- Plugins: explicit opt-in, documented capabilities, no credential collection or automated account actions.
- Compatibility: preserve Electron security settings and original application behavior; fail closed on unknown layouts.

Development status: initial foundation; live Discord integration is not yet verified.
