// Users get these declarations from the types the integration injects, which list only the
// features they turned on; this copy is for building the package itself.
declare namespace App {
  interface Locals {
    flash: import('./flash').Flash
    old: import('./old-input').OldInput
    csrfToken: string
  }
}
