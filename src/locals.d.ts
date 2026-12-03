// Users get this declaration from the types the integration injects; this copy is for building
// the package itself.
declare namespace App {
  interface Locals {
    flash: import('./flash').Flash
  }
}
