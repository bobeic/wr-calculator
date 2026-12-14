// Prints the jungle measurement sheet for the current patch.
// Usage: pnpm --filter @wr-calc/data jungle-sheet > ../../docs/test-sheets/jungle-<patch>.md
import { CURRENT_PATCH } from '../src/patches/registry'
import { renderJungleSheet } from '../src/jungle'

process.stdout.write(renderJungleSheet(CURRENT_PATCH))
