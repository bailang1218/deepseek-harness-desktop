# Agent Note: Desktop community plugin and skill hubs

Status: implemented

English | [中文](2026-08-22-desktop-community-marketplaces.zh.md)

## Problem

The desktop Web profile exposed the built-in plugin configuration and inventory, but a fresh installation did not make the community plugin and skill discovery surfaces part of the shipped runtime. The desktop bundle checks and documentation also tracked only the existing community bundle set.

## Decision

Keep `dshmarket` as the only plugin marketplace because it already uses the profile package manager and provides a curated catalog with install, update, uninstall, and toggle actions. Its successfully loaded online registry is augmented by twelve validated records that remain absent from the upstream catalog but were present in the bundled community index. Online records win on name, repository, or npm identity; only source-valid supplemental records enter the existing search, category, card, and install flow. Add `dsh-skill-hub` 0.2.5 as the skills marketplace and manager because it uses the official skill registry and supports GitHub import, diagnostics, enable/disable, and updates. Both packages are installation-owned layers in the desktop Web profile; user-installed packages remain in the user profile.

The desktop dependency closure, runtime archive requirements, third-party notices, bilingual README, and runtime bundle test all include the skills hub. The profile composer continues to deduplicate carrier layers before profile-local plugins.

## Alternatives considered

- Keep Plugin Market and Community Plugins as separate navigation entries. Rejected because both surfaces promised plugin discovery and installation while presenting different, partially overlapping catalogs.
- Replace `dshmarket` with the legacy community page. Rejected because the legacy page lacks the market's package-manager-backed update, uninstall, toggle, and source-validation flow.
- Copy every legacy catalog row into the market unconditionally. Rejected because stale or mismatched package identities would become executable install inputs; only independently validated missing records are merged, and online records retain precedence.

## Consequences

After rebuilding or restarting the desktop carrier, Settings exposes one Plugin Market entry and a separate Skills entry. The legacy community page does not mount; its missing catalog records appear inside Plugin Market after the online registry loads. The skills hub can import and manage skills without changing the Harness source tree. Installing third-party packages still executes their lifecycle code, so the catalog and user-supplied sources must be treated as code execution inputs. The supplemental records do not turn Plugin Market into an offline catalog: an online-registry failure remains an explicit load failure.

## Validation

- `vitest run packages/boot/app-boot/tests/profile.spec.ts --reporter=dot`
- `vitest run scripts/desktop-runtime.spec.ts scripts/gen-third-party-notices.spec.ts --reporter=dot`
- `node scripts/sync-desktop-runtime-manifest.ts`
- `tsx scripts/verify-translation-pairing.ts apps/desktop/README.md`
- Source-plane profile composition resolves both `dsh-market` and `skill-hub` rows from `apps/desktop/package.json`.
